/* eslint-disable @typescript-eslint/no-explicit-any */
import connectToDatabase from '@/lib/db';
import FraudCheck from '@/models/FraudCheck';
import GlobalSettings from '@/models/GlobalSettings';

export function normalizeFraudCheckData(data: any) {
  if (!data || data.status !== 'success' || !data.data) return data;

  const summary = data.data.summary;
  if (summary) {
    const total = Number(summary.total_parcel) || 0;
    const success = Number(summary.success_parcel) || 0;
    const realSuccessRatio = total > 0 ? Math.round((success / total) * 1000) / 10 : 0;
    summary.success_ratio = realSuccessRatio;
    summary.calculation_note = `Delivery success rate: ${success} delivered out of ${total} parcels (${realSuccessRatio}%).`;

    const reportsCount = Array.isArray(data.reports) ? data.reports.length : 0;
    if (reportsCount > 0) {
      data.risk_verdict = {
        level: 'high_risk',
        label: 'High risk',
        action: 'Merchant fraud reports found. Verify before shipping.',
        color: 'red',
        reasons: [`${reportsCount} fraud report(s) found from merchants`, `Delivery success rate: ${realSuccessRatio}%`],
      };
    } else if (total === 0) {
      data.risk_verdict = {
        level: 'new_customer',
        label: 'New customer',
        action: 'No previous courier history',
        color: 'blue',
        reasons: ['No parcel history found'],
      };
    } else if (realSuccessRatio >= 70) {
      data.risk_verdict = {
        level: 'low_risk',
        label: 'Low risk',
        action: 'Safe to ship',
        color: 'green',
        reasons: [`Delivery success rate (${realSuccessRatio}%)`],
      };
    } else if (realSuccessRatio >= 50) {
      data.risk_verdict = {
        level: 'medium_risk',
        label: 'Medium risk',
        action: 'Verify phone & address before shipping',
        color: 'yellow',
        reasons: [`Moderate delivery success rate (${realSuccessRatio}%)`],
      };
    } else {
      data.risk_verdict = {
        level: 'high_risk',
        label: 'High risk',
        action: 'Call customer before shipping / Advance delivery charge recommended',
        color: 'red',
        reasons: [`Low delivery success rate (${realSuccessRatio}%)`],
      };
    }
  }

  return data;
}

export async function ensureFraudCheckCached(phone?: string | null): Promise<any | null> {
  const cleanPhone = String(phone || '').trim();
  if (!cleanPhone) return null;

  try {
    await connectToDatabase();
    const existing = await FraudCheck.findOne({ phone: cleanPhone }).lean() as any;
    if (existing?.data) {
      return normalizeFraudCheckData(existing.data);
    }

    const settingsDoc = await GlobalSettings.findOne().sort({ updatedAt: -1 });
    const settings = settingsDoc ? settingsDoc.toObject({ getters: true }) : null;
    const apiKey = settings?.courierConfig?.bdCourier?.apiKey;
    if (!apiKey) return null;

    const res = await fetch('https://api.bdcourier.com/courier-check', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ phone: cleanPhone }),
    });

    if (!res.ok) return null;
    const rawData = await res.json();
    const normalized = normalizeFraudCheckData(rawData);

    await FraudCheck.findOneAndUpdate(
      { phone: cleanPhone },
      { data: normalized },
      { upsert: true, new: true }
    );

    return normalized;
  } catch (err) {
    console.error('[ensureFraudCheckCached] error:', err);
    return null;
  }
}

export async function attachFraudCheckToOrders<T extends Record<string, any>>(orders: T[]): Promise<T[]> {
  if (!Array.isArray(orders) || orders.length === 0) return orders;

  try {
    const phones = Array.from(
      new Set(
        orders
          .map((o) => String(o?.shippingAddress?.phone || o?.customer?.phone || '').trim())
          .filter(Boolean)
      )
    );
    if (phones.length === 0) return orders;

    await connectToDatabase();
    const docs = await FraudCheck.find({ phone: { $in: phones } }).lean() as any[];
    const fraudMap = new Map<string, any>();
    for (const doc of docs) {
      if (doc?.phone && doc?.data) {
        fraudMap.set(doc.phone, normalizeFraudCheckData(doc.data));
      }
    }

    return orders.map((o) => {
      const phone = String(o?.shippingAddress?.phone || o?.customer?.phone || '').trim();
      const fraudCheck = phone ? fraudMap.get(phone) || null : null;
      return {
        ...o,
        fraudCheck,
      };
    });
  } catch (err) {
    console.error('[attachFraudCheckToOrders] error:', err);
    return orders;
  }
}

export async function getCachedFraudCheck(phone?: string | null): Promise<any | null> {
  const cleanPhone = String(phone || '').trim();
  if (!cleanPhone) return null;
  try {
    await connectToDatabase();
    const doc = await FraudCheck.findOne({ phone: cleanPhone }).lean() as any;
    return doc?.data ? normalizeFraudCheckData(doc.data) : null;
  } catch {
    return null;
  }
}
