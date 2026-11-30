import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import Partner from '@/models/Partner';
import PartnerShareHistory from '@/models/PartnerShareHistory';
import { logActivity } from '@/lib/activityLogger';
import { canManagePartners, canViewPartners, getEffectiveRole } from '@/lib/magpiePermissions';

export async function GET() {
  const session = await auth();
  if (!canViewPartners(session)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await dbConnect();
  const history = await PartnerShareHistory.find()
    .sort({ effectiveDate: -1, createdAt: -1 })
    .lean();

  return NextResponse.json({ success: true, history });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!canManagePartners(session)) {
    return NextResponse.json(
      { error: 'Only Super Admin or Admin can update partner profit/loss sharing ratios' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const { effectiveDate, reason, shares } = body;

    if (!Array.isArray(shares) || shares.length === 0) {
      return NextResponse.json({ error: 'Partner shares array is required' }, { status: 400 });
    }

    await dbConnect();

    const activePartners = await Partner.find({ status: 'active' }).lean();
    const activeMap = new Map(activePartners.map((p) => [String(p._id), p]));

    let totalProfit = 0;
    let totalLoss = 0;
    const normalizedShares = [];

    for (const entry of shares) {
      const p = activeMap.get(String(entry.partnerId));
      if (!p) {
        return NextResponse.json(
          { error: `Invalid or inactive partner ID: ${entry.partnerId}` },
          { status: 400 }
        );
      }
      const profitPct = Number(entry.profitSharePercent);
      const lossPct =
        entry.lossSharePercent !== undefined ? Number(entry.lossSharePercent) : profitPct;

      if (isNaN(profitPct) || profitPct < 0 || profitPct > 100) {
        return NextResponse.json({ error: 'Profit share percent must be between 0 and 100' }, { status: 400 });
      }
      if (isNaN(lossPct) || lossPct < 0 || lossPct > 100) {
        return NextResponse.json({ error: 'Loss share percent must be between 0 and 100' }, { status: 400 });
      }

      totalProfit += profitPct;
      totalLoss += lossPct;
      normalizedShares.push({
        partnerId: p._id,
        partnerCode: p.partnerCode,
        partnerName: p.name,
        profitSharePercent: Number(profitPct.toFixed(2)),
        lossSharePercent: Number(lossPct.toFixed(2)),
      });
    }

    // Strict 100% validation rule from MAGPIE specification
    if (Math.abs(totalProfit - 100) > 0.01) {
      return NextResponse.json(
        { error: `Total Profit Sharing Percentage must equal exactly 100% (currently ${totalProfit.toFixed(2)}%)` },
        { status: 400 }
      );
    }

    if (Math.abs(totalLoss - 100) > 0.01) {
      return NextResponse.json(
        { error: `Total Loss Sharing Percentage must equal exactly 100% (currently ${totalLoss.toFixed(2)}%)` },
        { status: 400 }
      );
    }

    const effDate = effectiveDate ? new Date(effectiveDate) : new Date();

    const snapshot = await PartnerShareHistory.create({
      effectiveDate: effDate,
      shares: normalizedShares,
      totalProfitPercent: Number(totalProfit.toFixed(2)),
      totalLossPercent: Number(totalLoss.toFixed(2)),
      reason: reason?.trim() || 'Partner sharing ratio updated',
      createdBy: (session?.user as any)?.id || null,
      createdByEmail: session?.user?.email || undefined,
      isLocked: true,
    });

    // Update active partners' current ratios
    await Promise.all(
      normalizedShares.map((s) =>
        Partner.updateOne(
          { _id: s.partnerId },
          {
            $set: {
              profitSharePercent: s.profitSharePercent,
              lossSharePercent: s.lossSharePercent,
            },
          }
        )
      )
    );

    await logActivity({
      userId: (session?.user as any)?.id,
      userEmail: session?.user?.email || undefined,
      role: getEffectiveRole(session),
      action: 'UPDATE_PARTNER_SHARES',
      resource: 'PartnerShareHistory',
      resourceId: String(snapshot._id),
      details: {
        effectiveDate: effDate.toISOString(),
        reason: snapshot.reason,
        shares: normalizedShares.map((s) => ({
          partner: s.partnerName,
          profit: s.profitSharePercent,
          loss: s.lossSharePercent,
        })),
      },
    });

    return NextResponse.json({ success: true, snapshot }, { status: 201 });
  } catch (err: any) {
    console.error('[Partner Shares POST] Error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to update partner shares' }, { status: 500 });
  }
}
