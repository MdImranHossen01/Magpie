import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import ProfitDistribution from '@/models/ProfitDistribution';
import CorporateOrder from '@/models/CorporateOrder';
import PartnerTransaction from '@/models/PartnerTransaction';
import { applyApprovedPartnerTransaction } from '@/lib/partnerLedgerHelper';
import { logActivity } from '@/lib/activityLogger';
import { canApproveFinancials, generateCode, getEffectiveRole } from '@/lib/magpiePermissions';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!canApproveFinancials(session)) {
    return NextResponse.json(
      { error: 'Only Super Admin or Admin can approve profit distributions' },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const { decision } = body;

    if (decision !== 'approved' && decision !== 'rejected') {
      return NextResponse.json({ error: 'decision must be approved or rejected' }, { status: 400 });
    }

    await dbConnect();
    const dist = await ProfitDistribution.findById(id);
    if (!dist) {
      return NextResponse.json({ error: 'Distribution record not found' }, { status: 404 });
    }

    if (dist.isLocked || dist.approvalStatus !== 'pending') {
      return NextResponse.json(
        { error: 'This profit distribution is already finalized and locked' },
        { status: 409 }
      );
    }

    dist.approvalStatus = decision;
    dist.approvedBy = (session?.user as any)?.id || null;
    dist.approvedByEmail = session?.user?.email || undefined;
    dist.approvedAt = new Date();
    dist.isLocked = true;
    await dist.save();

    if (decision === 'approved') {
      await CorporateOrder.updateMany(
        { _id: { $in: dist.orderIds } },
        {
          $set: {
            isProfitDistributed: true,
            profitDistributionId: dist._id,
            isLocked: true,
          },
        }
      );

      for (const alloc of dist.allocations) {
        const amt = Math.abs(alloc.amount);
        if (amt <= 0) continue;

        const tx = await PartnerTransaction.create({
          transactionCode: generateCode('PTX'),
          partnerId: alloc.partnerId,
          partnerName: alloc.partnerName,
          ledgerType: 'profit',
          transactionType: dist.isLoss ? 'loss_allocation' : 'profit_distribution',
          amount: amt,
          direction: dist.isLoss ? 'out' : 'in',
          effectiveDate: dist.effectiveDate,
          referenceId: dist.distributionCode,
          description: `${dist.isLoss ? 'Loss' : 'Profit'} distribution (${dist.periodLabel}) — ${alloc.sharePercent}% share`,
          approvalStatus: 'approved',
          requestedBy: dist.distributedBy || null,
          requestedByEmail: dist.distributedByEmail,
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
      action: decision === 'approved' ? 'APPROVE_PROFIT_DISTRIBUTION' : 'REJECT_PROFIT_DISTRIBUTION',
      resource: 'ProfitDistribution',
      resourceId: String(dist._id),
      details: {
        distributionCode: dist.distributionCode,
        periodLabel: dist.periodLabel,
        netProfitOrLoss: dist.netProfitOrLoss,
        decision,
      },
    });

    return NextResponse.json({ success: true, distribution: dist });
  } catch (err: any) {
    console.error('[ProfitDistribution Approve] Error:', err);
    return NextResponse.json({ error: err?.message || 'Approval failed' }, { status: 500 });
  }
}
