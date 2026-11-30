import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import Quotation from '@/models/Quotation';
import { logActivity } from '@/lib/activityLogger';
import {
  canManageCatalogAndQuotations,
  canManageCorporateOrders,
  getEffectiveRole,
} from '@/lib/magpiePermissions';

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!canManageCatalogAndQuotations(session) && !canManageCorporateOrders(session)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await dbConnect();
  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const search = searchParams.get('search')?.trim();

  const query: any = {};
  if (status && status !== 'all') query.status = status;
  if (search) {
    const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [
      { quotationCode: rx },
      { customerName: rx },
      { companyName: rx },
      { phone: rx },
      { email: rx },
    ];
  }

  const quotations = await Quotation.find(query).sort({ createdAt: -1 }).limit(300).lean();
  return NextResponse.json({ success: true, quotations });
}

export async function PATCH(request: NextRequest) {
  const session = await auth();
  if (!canManageCatalogAndQuotations(session) && !canManageCorporateOrders(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { quotationId, status, quotedAmount, adminNotes } = body;

    if (!quotationId) {
      return NextResponse.json({ error: 'quotationId is required' }, { status: 400 });
    }

    await dbConnect();
    const q = await Quotation.findById(quotationId);
    if (!q) {
      return NextResponse.json({ error: 'Quotation not found' }, { status: 404 });
    }

    const previousStatus = q.status;
    if (status) q.status = status;
    if (quotedAmount !== undefined) q.quotedAmount = Number(quotedAmount) || 0;
    if (adminNotes !== undefined) q.adminNotes = String(adminNotes).trim();

    await q.save();

    await logActivity({
      userId: (session?.user as any)?.id,
      userEmail: session?.user?.email || undefined,
      role: getEffectiveRole(session),
      action: 'UPDATE_QUOTATION',
      resource: 'Quotation',
      resourceId: String(q._id),
      details: {
        quotationCode: q.quotationCode,
        previousStatus,
        newStatus: q.status,
        quotedAmount: q.quotedAmount,
      },
    });

    return NextResponse.json({ success: true, quotation: q });
  } catch (err: any) {
    console.error('[Admin Quotations PATCH] Error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to update quotation' }, { status: 500 });
  }
}
