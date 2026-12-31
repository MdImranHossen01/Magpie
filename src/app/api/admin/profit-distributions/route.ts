import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import CorporateOrder from '@/models/CorporateOrder';
import Bill from '@/models/Bill';
import Expense from '@/models/Expense';
import ProfitDistribution from '@/models/ProfitDistribution';
import PartnerTransaction from '@/models/PartnerTransaction';
import {
  applyApprovedPartnerTransaction,
  calculateProRataPartnerAllocations,
} from '@/lib/partnerLedgerHelper';
import GlobalSettings from '@/models/GlobalSettings';
import { logActivity } from '@/lib/activityLogger';
import {
  canApproveFinancials,
  canManageAccounting,
  canViewPartners,
  generateCode,
  getEffectiveRole,
} from '@/lib/magpiePermissions';

export async function GET() {
  const session = await auth();
  if (!canViewPartners(session)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await dbConnect();
  const [distributions, undistributedOrders, undistributedBills] = await Promise.all([
    ProfitDistribution.find().sort({ effectiveDate: -1, createdAt: -1 }).limit(100).lean(),
    CorporateOrder.find({
      isProfitDistributed: false,
      status: { $in: ['Delivered', 'Completed'] },
    })
      .sort({ orderDate: -1 })
      .lean(),
    Bill.find({
      documentType: 'bill',
      status: 'Paid',
      isProfitDistributed: { $ne: true },
    })
      .sort({ date: -1 })
      .lean(),
  ]);

  const combinedUndistributed = [
    ...undistributedOrders,
    ...(undistributedBills as any[]).map((b) => ({
      _id: b._id,
      orderCode: b.invoiceNo,
      orderDate: b.date || b.createdAt,
      customerName: b.clientName,
      companyName: 'Personal / Client Bill',
      totalSales: Number(b.total) || 0,
      totalCost: 0,
      netProfit: Number(b.total) || 0,
      status: 'Completed',
    })),
  ].sort((a: any, b: any) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime());

  return NextResponse.json({
    success: true,
    distributions,
    undistributedOrders: combinedUndistributed,
  });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!canManageAccounting(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { periodLabel, fromDate, toDate, effectiveDate, includeOperatingExpenses, notes, autoApprove } =
      body;

    if (!periodLabel?.trim() || !fromDate || !toDate) {
      return NextResponse.json(
        { error: 'periodLabel, fromDate, and toDate are required' },
        { status: 400 }
      );
    }

    await dbConnect();
    const from = new Date(fromDate);
    const to = new Date(toDate);
    to.setHours(23, 59, 59, 999);
    const effDate = effectiveDate ? new Date(effectiveDate) : to;

    const settings = await GlobalSettings.findOne().select('partnerPolicy').lean();
    const effectiveDateMode =
      body.effectiveDateMode || settings?.partnerPolicy?.effectiveDateMode || 'joining_date';

    const [orders, paidBills] = await Promise.all([
      CorporateOrder.find({
        isProfitDistributed: false,
        status: { $in: ['Delivered', 'Completed'] },
        orderDate: { $gte: from, $lte: to },
      }).lean(),
      Bill.find({
        documentType: 'bill',
        status: 'Paid',
        isProfitDistributed: { $ne: true },
        date: { $gte: from, $lte: to },
      }).lean(),
    ]);

    if (orders.length === 0 && paidBills.length === 0) {
      return NextResponse.json(
        { error: 'No undistributed Delivered/Completed orders or Paid client bills found in the selected date range.' },
        { status: 400 }
      );
    }

    const totalRevenue =
      orders.reduce((s, o) => s + (o.totalSales || 0), 0) +
      (paidBills as any[]).reduce((s, b) => s + (Number(b.total) || 0), 0);
    const totalOrderCost = orders.reduce((s, o) => s + (o.totalCost || 0), 0);

    let totalOperatingExpense = 0;
    if (includeOperatingExpenses) {
      const orderCodeSet = new Set(orders.map((o: any) => o.orderCode).filter(Boolean));
      const expenses = await Expense.find({
        resellerId: null,
        type: { $ne: 'income' },
        date: { $gte: from, $lte: to },
      }).lean();
      totalOperatingExpense = expenses
        .filter((e: any) => !e.reference || !orderCodeSet.has(e.reference))
        .reduce((s, e: any) => s + (Number(e.amount) || 0), 0);
    }

    const netProfitOrLoss = Number((totalRevenue - totalOrderCost - totalOperatingExpense).toFixed(2));
    const isLoss = netProfitOrLoss < 0;

    const { snapshot, allocations } = await calculateProRataPartnerAllocations({
      fromDate: from,
      toDate: to,
      effectiveDate: effDate,
      netProfitOrLoss,
      effectiveDateMode,
    });

    if (!snapshot || allocations.length === 0) {
      return NextResponse.json(
        {
          error:
            'No valid 100% Partner Profit/Loss Sharing ratio found for this Effective Date. Please configure Partner Shares first.',
        },
        { status: 400 }
      );
    }

    const shouldApproveNow = Boolean(autoApprove) && canApproveFinancials(session);

    const distribution = await ProfitDistribution.create({
      distributionCode: generateCode('PRD'),
      periodLabel: periodLabel.trim(),
      fromDate: from,
      toDate: to,
      effectiveDate: effDate,
      totalRevenue: Number(totalRevenue.toFixed(2)),
      totalOrderCost: Number(totalOrderCost.toFixed(2)),
      totalOperatingExpense: Number(totalOperatingExpense.toFixed(2)),
      netProfitOrLoss,
      isLoss,
      ratioSnapshotId: snapshot._id || null,
      orderIds: orders.map((o) => o._id),
      allocations,
      approvalStatus: shouldApproveNow ? 'approved' : 'pending',
      distributedBy: (session?.user as any)?.id || null,
      distributedByEmail: session?.user?.email || undefined,
      approvedBy: shouldApproveNow ? (session?.user as any)?.id || null : null,
      approvedByEmail: shouldApproveNow ? session?.user?.email || undefined : undefined,
      approvedAt: shouldApproveNow ? new Date() : null,
      notes: notes?.trim() || '',
      isLocked: shouldApproveNow,
    });

    if (shouldApproveNow) {
      // Lock all included corporate orders & client bills so historical profit can never be altered
      if (orders.length > 0) {
        await CorporateOrder.updateMany(
          { _id: { $in: distribution.orderIds } },
          {
            $set: {
              isProfitDistributed: true,
              profitDistributionId: distribution._id,
              isLocked: true,
            },
          }
        );
      }
      if (paidBills.length > 0) {
        await Bill.updateMany(
          { _id: { $in: paidBills.map((b: any) => b._id) } },
          {
            $set: {
              isProfitDistributed: true,
              profitDistributionId: distribution._id,
            },
          }
        );
      }

      // Post immutable PartnerTransaction for each partner
      for (const alloc of distribution.allocations) {
        const amt = Math.abs(alloc.amount);
        if (amt <= 0) continue;

        const tx = await PartnerTransaction.create({
          transactionCode: generateCode('PTX'),
          partnerId: alloc.partnerId,
          partnerName: alloc.partnerName,
          ledgerType: 'profit',
          transactionType: isLoss ? 'loss_allocation' : 'profit_distribution',
          amount: amt,
          direction: isLoss ? 'out' : 'in',
          effectiveDate: effDate,
          referenceId: distribution.distributionCode,
          description: `${isLoss ? 'Loss' : 'Profit'} distribution (${distribution.periodLabel}) — ${alloc.sharePercent}% share`,
          approvalStatus: 'approved',
          requestedBy: (session?.user as any)?.id || null,
          requestedByEmail: session?.user?.email || undefined,
          approvedBy: (session?.user as any)?.id || null,
          approvedByEmail: session?.user?.email || undefined,
          approvedAt: new Date(),
          isLocked: true,
        });

        await applyApprovedPartnerTransaction(tx);
      }
    }

    await logActivity({
      userId: (session?.user as any)?.id,
      userEmail: session?.user?.email || undefined,
      role: getEffectiveRole(session),
      action: shouldApproveNow ? 'DISTRIBUTE_AND_LOCK_PROFIT' : 'REQUEST_PROFIT_DISTRIBUTION',
      resource: 'ProfitDistribution',
      resourceId: String(distribution._id),
      details: {
        distributionCode: distribution.distributionCode,
        periodLabel: distribution.periodLabel,
        netProfitOrLoss: distribution.netProfitOrLoss,
        orderCount: orders.length,
        approvalStatus: distribution.approvalStatus,
      },
    });

    return NextResponse.json({ success: true, distribution }, { status: 201 });
  } catch (err: any) {
    console.error('[ProfitDistributions POST] Error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to distribute profit/loss' }, { status: 500 });
  }
}
