import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import GlobalSettings from '@/models/GlobalSettings';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

interface VercelChargeLine {
  BilledCost?: number;
  EffectiveCost?: number;
  BillingPeriodStart?: string;
  BillingPeriodEnd?: string;
  ChargePeriodStart?: string;
  ChargePeriodEnd?: string;
  ServiceName?: string;
  ChargeDescription?: string;
  ServiceCategory?: string;
  x_ServiceCategory?: string;
  ConsumedQuantity?: number;
  ConsumedUnit?: string;
  Tags?: {
    ProjectId?: string;
    ProjectName?: string;
  };
}

interface CacheEntry {
  expiresAt: number;
  data: any;
}

const usageCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;

    if (!session?.user || !['admin', 'super_admin'].includes(role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();
    const settings = await GlobalSettings.findOne().sort({ updatedAt: -1 }).lean();

    const showToAdmin = Boolean(settings?.vercelUsageConfig?.showToAdmin);
    const monthlyLimitUsd =
      typeof settings?.vercelUsageConfig?.monthlyLimitUsd === 'number' &&
      settings.vercelUsageConfig.monthlyLimitUsd > 0
        ? settings.vercelUsageConfig.monthlyLimitUsd
        : 4;

    if (role !== 'super_admin' && !showToAdmin) {
      return NextResponse.json(
        { error: 'Cloud usage dashboard is currently disabled by Super Admin.' },
        { status: 403 }
      );
    }

    const token = process.env.VERCEL_TOKEN?.trim();
    let teamId = process.env.VERCEL_ORG_ID?.trim() || '';
    const projectId = process.env.VERCEL_PROJECT_ID?.trim();

    if (!token || !projectId) {
      return NextResponse.json(
        {
          error: 'Cloud usage monitoring is not configured for this store.',
        },
        { status: 400 }
      );
    }

    const forceRefresh = req.nextUrl.searchParams.get('refresh') === 'true';
    const cacheKey = `${projectId}`;

    // Check in-memory 1h cache first, then persistent MongoDB 1h snapshot (survives serverless cold starts)
    const cached = usageCache.get(cacheKey);
    const dbCachedAt = settings?.vercelUsageConfig?.cachedAt
      ? new Date(settings.vercelUsageConfig.cachedAt).getTime()
      : 0;
    const dbSnapshot =
      !forceRefresh &&
      settings?.vercelUsageConfig?.cachedSnapshot &&
      dbCachedAt > 0 &&
      Date.now() - dbCachedAt < CACHE_TTL_MS
        ? settings.vercelUsageConfig.cachedSnapshot
        : null;

    const subscriptionExpiry = settings?.saasSubscription?.expiryDate
      ? new Date(settings.saasSubscription.expiryDate)
      : null;
    const subscriptionStatus = settings?.saasSubscription?.status || 'Active';
    const subscriptionDaysLeft = subscriptionExpiry
      ? Math.ceil((subscriptionExpiry.getTime() - Date.now()) / (24 * 60 * 60 * 1000))
      : null;
    const subscriptionInfo = {
      expiryDate: subscriptionExpiry ? subscriptionExpiry.toISOString() : null,
      status: subscriptionStatus,
      daysLeft: subscriptionDaysLeft,
    };

    const activeCache = !forceRefresh && cached && cached.expiresAt > Date.now() ? cached.data : dbSnapshot;

    if (activeCache) {
      const totalCostUsd = Number(activeCache.summary?.totalCostUsd || 0);
      return NextResponse.json({
        ...activeCache,
        subscription: subscriptionInfo,
        summary: {
          ...activeCache.summary,
          monthlyLimitUsd,
          remainingUsd: Math.max(0, Number((monthlyLimitUsd - totalCostUsd).toFixed(4))),
          usagePercent: Number(Math.min(100, (totalCostUsd / monthlyLimitUsd) * 100).toFixed(2)),
        },
        cached: true,
      });
    }

    const headers = {
      Authorization: `Bearer ${token}`,
    };

    const now = new Date();
    let projectInfo: any = null;
    let teamInfo: any = null;

    // 1. Try resolving project with configured teamId first
    if (teamId) {
      const [pRes, tRes] = await Promise.all([
        fetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}?teamId=${encodeURIComponent(teamId)}`, {
          headers,
          cache: 'no-store',
        }).catch(() => null),
        fetch(`https://api.vercel.com/v2/teams/${encodeURIComponent(teamId)}`, {
          headers,
          cache: 'no-store',
        }).catch(() => null),
      ]);
      if (pRes && pRes.ok) {
        projectInfo = await pRes.json().catch(() => null);
      }
      if (tRes && tRes.ok) {
        teamInfo = await tRes.json().catch(() => null);
      }
    }

    // 2. Auto-detect teamId if VERCEL_ORG_ID was missing or pointed to an older team
    if (!projectInfo) {
      const teamsRes = await fetch('https://api.vercel.com/v2/teams', {
        headers,
        cache: 'no-store',
      }).catch(() => null);

      if (teamsRes && teamsRes.ok) {
        const teamsData = await teamsRes.json().catch(() => ({ teams: [] }));
        const teams: any[] = Array.isArray(teamsData?.teams) ? teamsData.teams : [];

        // Check each team in parallel to find which one owns this projectId
        const checks = await Promise.all(
          teams.map(async (t) => {
            const pRes = await fetch(
              `https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}?teamId=${encodeURIComponent(t.id)}`,
              { headers, cache: 'no-store' }
            ).catch(() => null);
            if (pRes && pRes.ok) {
              const pJson = await pRes.json().catch(() => null);
              return { team: t, project: pJson };
            }
            return null;
          })
        );

        const match = checks.find(Boolean);
        if (match) {
          teamId = match.team.id;
          teamInfo = match.team;
          projectInfo = match.project;
        }
      }
    }

    if (!teamId) {
      return NextResponse.json(
        {
          error: 'Unable to resolve cloud hosting account for this store.',
        },
        { status: 400 }
      );
    }

    const periodStartDate = teamInfo?.billing?.period?.start
      ? new Date(teamInfo.billing.period.start)
      : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const periodEndDate = teamInfo?.billing?.period?.end
      ? new Date(teamInfo.billing.period.end)
      : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

    const teamQuery = `teamId=${encodeURIComponent(teamId)}&`;
    const chargesUrl = `https://api.vercel.com/v1/billing/charges?${teamQuery}from=${encodeURIComponent(
      periodStartDate.toISOString()
    )}&to=${encodeURIComponent(now.toISOString())}`;

    const chargesRes = await fetch(chargesUrl, { headers, cache: 'no-store' });

    if (!chargesRes.ok) {
      const errText = await chargesRes.text().catch(() => '');
      console.error('[Cloud Usage API] Billing charges fetch failed:', chargesRes.status, errText.slice(0, 300));
      return NextResponse.json(
        {
          error: 'Unable to fetch cloud usage metrics right now. Please try again shortly.',
        },
        { status: 502 }
      );
    }

    // 2. Stream NDJSON line-by-line & only JSON.parse lines matching this projectId (low memory & super fast)
    const serviceMap = new Map<
      string,
      { name: string; category: string; costUsd: number; quantity: number; unit: string }
    >();
    const categoryMap = new Map<string, number>();
    const dailyMap = new Map<string, number>();

    let totalCostUsd = 0;
    let projectName = projectInfo?.name || settings?.brandName || 'Store Project';

    const processLine = (rawLine: string) => {
      if (!rawLine || !rawLine.includes(projectId)) return;
      try {
        const line: VercelChargeLine = JSON.parse(rawLine);
        if (line.Tags?.ProjectId !== projectId) return;

        if (line.Tags?.ProjectName) {
          projectName = line.Tags.ProjectName;
        }
        const cost = Number(line.EffectiveCost ?? line.BilledCost ?? 0);
        const qty = Number(line.ConsumedQuantity ?? 0);
        const rawServiceName = line.ServiceName || line.ChargeDescription || 'Other Usage';
        const serviceName = rawServiceName.replace(/vercel/gi, 'Cloud').trim();
        const rawCategory = line.x_ServiceCategory || line.ServiceCategory || 'General';
        const category = rawCategory.replace(/vercel/gi, 'Cloud').trim();
        const unit = line.ConsumedUnit || '';

        totalCostUsd += cost;

        const existing = serviceMap.get(serviceName);
        if (existing) {
          existing.costUsd += cost;
          existing.quantity += qty;
        } else {
          serviceMap.set(serviceName, {
            name: serviceName,
            category,
            costUsd: cost,
            quantity: qty,
            unit,
          });
        }

        categoryMap.set(category, (categoryMap.get(category) || 0) + cost);

        if (line.ChargePeriodStart) {
          const dayKey = line.ChargePeriodStart.slice(0, 10);
          dailyMap.set(dayKey, (dailyMap.get(dayKey) || 0) + cost);
        }
      } catch {
        // Ignore malformed NDJSON line
      }
    };

    if (chargesRes.body) {
      const reader = chargesRes.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let newlineIdx = buffer.indexOf('\n');
        while (newlineIdx !== -1) {
          const line = buffer.slice(0, newlineIdx).trim();
          buffer = buffer.slice(newlineIdx + 1);
          processLine(line);
          newlineIdx = buffer.indexOf('\n');
        }
      }
      buffer += decoder.decode();
      if (buffer.trim()) {
        processLine(buffer.trim());
      }
    } else {
      const fallbackText = await chargesRes.text();
      for (const rawLine of fallbackText.split('\n')) {
        processLine(rawLine.trim());
      }
    }

    const services = Array.from(serviceMap.values())
      .map((s) => ({
        name: s.name,
        category: s.category,
        costUsd: Number(s.costUsd.toFixed(4)),
        quantity: Number(s.quantity.toFixed(2)),
        unit: s.unit,
        sharePercent: totalCostUsd > 0 ? Number(((s.costUsd / totalCostUsd) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.costUsd - a.costUsd);

    const categories = Array.from(categoryMap.entries())
      .map(([name, cost]) => ({
        name,
        costUsd: Number(cost.toFixed(4)),
        sharePercent: totalCostUsd > 0 ? Number(((cost / totalCostUsd) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.costUsd - a.costUsd);

    const dailyTrend = Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, cost]) => {
        const d = new Date(`${date}T00:00:00Z`);
        const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
        return {
          date,
          label,
          costUsd: Number(cost.toFixed(4)),
        };
      });

    const daysLeft = Math.max(0, Math.ceil((periodEndDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)));
    const roundedTotal = Number(totalCostUsd.toFixed(4));

    const responsePayload = {
      project: {
        name: settings?.brandName || 'Cloud Store',
        updatedAt: projectInfo?.updatedAt || null,
      },
      subscription: subscriptionInfo,
      billingPeriod: {
        start: periodStartDate.toISOString(),
        end: periodEndDate.toISOString(),
        daysLeft,
      },
      summary: {
        totalCostUsd: roundedTotal,
        monthlyLimitUsd,
        remainingUsd: Math.max(0, Number((monthlyLimitUsd - roundedTotal).toFixed(4))),
        usagePercent: Number(Math.min(100, (roundedTotal / monthlyLimitUsd) * 100).toFixed(2)),
        activeServicesCount: services.length,
        topService: services[0]?.name || 'None',
      },
      services,
      categories,
      dailyTrend,
      fetchedAt: now.toISOString(),
    };

    usageCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      data: responsePayload,
    });

    // Persist snapshot in MongoDB for true 1-hour caching across serverless cold starts
    if (settings?._id) {
      await GlobalSettings.updateOne(
        { _id: settings._id },
        {
          $set: {
            'vercelUsageConfig.cachedSnapshot': responsePayload,
            'vercelUsageConfig.cachedAt': now,
          },
        }
      ).catch(() => {});
    }

    return NextResponse.json({ ...responsePayload, cached: false });
  } catch (error) {
    console.error('[Vercel Usage API] Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
