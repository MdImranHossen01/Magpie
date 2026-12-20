import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import Quotation from '@/models/Quotation';
import CorporateOrder from '@/models/CorporateOrder';
import { logActivity } from '@/lib/activityLogger';
import {
  canManageCatalogAndQuotations,
  canManageCorporateOrders,
  generateCode,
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
  const dueFollowUpsOnly = searchParams.get('dueFollowUps') === 'true';

  const query: any = {};
  if (status && status !== 'all') query.status = status;
  if (dueFollowUpsOnly) {
    query.followUpDate = { $ne: null, $lte: new Date(Date.now() + 3 * 86400000) };
    query.followUpStatus = 'pending';
  }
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
  const pendingFollowUpCount = await Quotation.countDocuments({
    followUpDate: { $ne: null, $lte: new Date(Date.now() + 2 * 86400000) },
    followUpStatus: 'pending',
  });

  return NextResponse.json({ success: true, quotations, pendingFollowUpCount });
}

/**
 * One-Click Order Creation from a Quotation
 */
export async function POST(request: NextRequest) {
  const session = await auth();
  if (!canManageCorporateOrders(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    if (body.action !== 'convert_to_order' || !body.quotationId) {
      return NextResponse.json({ error: 'Invalid action or missing quotationId' }, { status: 400 });
    }

    await dbConnect();
    const q = await Quotation.findById(body.quotationId);
    if (!q) {
      return NextResponse.json({ error: 'Quotation not found' }, { status: 404 });
    }
    if (q.convertedOrderId) {
      return NextResponse.json(
        { error: `This quotation was already converted to Order ${q.convertedOrderCode}` },
        { status: 409 }
      );
    }

    const items = q.items.map((it) => {
      const sellingPrice = Number(it.targetUnitPrice || 0);
      const quantity = Math.max(1, it.quantity);
      return {
        productId: it.productId || null,
        productName: it.productName,
        quantity,
        deliveredQuantity: 0,
        purchasePrice: 0,
        sellingPrice,
        linePurchaseTotal: 0,
        lineSalesTotal: Number((quantity * sellingPrice).toFixed(2)),
      };
    });

    const computedSales = items.reduce((s, i) => s + i.lineSalesTotal, 0);
    const totalSales = computedSales > 0 ? computedSales : Number(q.quotedAmount || 0);

    const order = await CorporateOrder.create({
      orderCode: generateCode('MGP'),
      quotationId: q._id,
      quotationCode: q.quotationCode,
      orderDate: new Date(),
      deliveryDate: q.expectedDeliveryDate || null,
      customerName: q.customerName,
      companyName: q.companyName || '',
      customerPhone: q.phone,
      customerEmail: q.email || '',
      customerAddress: q.address || '',
      items,
      totalSales,
      totalPurchaseCost: 0,
      totalExtraExpenses: 0,
      totalCost: 0,
      estimatedTotalCost: 0,
      costVariance: 0,
      netProfit: totalSales,
      customerAdvance: 0,
      customerPaid: 0,
      customerDue: totalSales,
      supplierPaid: 0,
      supplierPayable: 0,
      attachments: (q.attachments || []).map((a) => ({
        name: a.name,
        url: a.url,
        type: a.type === 'product_image' ? 'product_image' : a.type === 'design' ? 'design' : 'po_document',
        uploadedByEmail: session?.user?.email || undefined,
        uploadedAt: new Date(),
      })),
      history: [
        {
          action: 'CONVERTED_FROM_QUOTATION',
          summary: `One-click order created from Quotation ${q.quotationCode} (Rev v${q.revisionNumber || 1})`,
          actorEmail: session?.user?.email || undefined,
          timestamp: new Date(),
        },
      ],
      status: 'Confirmed',
      notes: q.adminNotes || q.message || '',
      createdBy: (session?.user as any)?.id || null,
      createdByEmail: session?.user?.email || undefined,
    });

    q.status = 'Converted';
    q.convertedOrderId = order._id;
    q.convertedOrderCode = order.orderCode;
    await q.save();

    await logActivity({
      userId: (session?.user as any)?.id,
      userEmail: session?.user?.email || undefined,
      role: getEffectiveRole(session),
      action: 'CONVERT_QUOTATION_TO_ORDER',
      resource: 'Quotation',
      resourceId: String(q._id),
      details: { quotationCode: q.quotationCode, orderCode: order.orderCode },
    });

    return NextResponse.json({ success: true, order, quotation: q }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Conversion failed' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const session = await auth();
  if (!canManageCatalogAndQuotations(session) && !canManageCorporateOrders(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const {
      quotationId,
      status,
      quotedAmount,
      adminNotes,
      items,
      followUpDate,
      followUpNote,
      followUpStatus,
      newAttachment,
    } = body;

    if (!quotationId) {
      return NextResponse.json({ error: 'quotationId is required' }, { status: 400 });
    }

    await dbConnect();
    const q = await Quotation.findById(quotationId);
    if (!q) {
      return NextResponse.json({ error: 'Quotation not found' }, { status: 404 });
    }

    const previousStatus = q.status;
    const isContentRevision =
      quotedAmount !== undefined || Array.isArray(items) || adminNotes !== undefined || (status && status !== q.status);

    if (status) q.status = status;
    if (quotedAmount !== undefined) q.quotedAmount = Number(quotedAmount) || 0;
    if (adminNotes !== undefined) q.adminNotes = String(adminNotes).trim();
    if (Array.isArray(items) && items.length > 0) q.items = items;
    if (followUpDate !== undefined) q.followUpDate = followUpDate ? new Date(followUpDate) : null;
    if (followUpNote !== undefined) q.followUpNote = String(followUpNote).trim();
    if (followUpStatus) q.followUpStatus = followUpStatus;
    if (newAttachment?.url?.trim()) {
      q.attachments.push({
        name: String(newAttachment.name || 'Attachment').trim(),
        url: String(newAttachment.url).trim(),
        type: newAttachment.type || 'document',
        uploadedAt: new Date(),
      });
    }

    if (isContentRevision) {
      q.revisionNumber = (q.revisionNumber || 1) + 1;
      q.revisions.push({
        version: q.revisionNumber,
        date: new Date(),
        quotedAmount: q.quotedAmount,
        status: q.status,
        adminNotes: q.adminNotes,
        items: q.items,
        updatedByEmail: session?.user?.email || undefined,
      });
    }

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
        revisionNumber: q.revisionNumber,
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
