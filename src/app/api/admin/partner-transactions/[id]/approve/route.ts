import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import PartnerTransaction from '@/models/PartnerTransaction';
import {
  applyApprovedPartnerTransaction,
  validateCapitalReturnSafety,
} from '@/lib/partnerLedgerHelper';
import { logActivity } from '@/lib/activityLogger';
import { canApproveFinancials, getEffectiveRole } from '@/lib/magpiePermissions';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!canApproveFinancials(session)) {
    return NextResponse.json(
      { error: 'Only Super Admin or Admin can approve/reject financial transactions' },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const { decision, rejectionReason } = body; // 'approved' | 'rejected'

    if (decision !== 'approved' && decision !== 'rejected') {
      return NextResponse.json({ error: 'decision must be approved or rejected' }, { status: 400 });
    }

    await dbConnect();
    const tx = await PartnerTransaction.findById(id);
    if (!tx) {
      return NextResponse.json({ error: 'Transaction not found' }, { status: 404 });
    }

    if (tx.isLocked || tx.approvalStatus !== 'pending') {
      return NextResponse.json(
        { error: 'This financial record is already finalized and locked against modification' },
        { status: 409 }
      );
    }

    if (
      decision === 'approved' &&
      (tx.transactionType === 'capital_return' || tx.transactionType === 'capital_withdrawal')
    ) {
      const liquidityCheck = await validateCapitalReturnSafety(String(tx.partnerId), tx.amount);
      if (!liquidityCheck.safe && !body.forceOverride) {
        return NextResponse.json(
          {
            error:
              liquidityCheck.warnings[0] ||
              'Capital return blocked by Outstanding Liability & Cash Flow check',
            liquidityCheck,
          },
          { status: 400 }
        );
      }
    }

    tx.approvalStatus = decision;
    tx.approvedBy = (session?.user as any)?.id || null;
    tx.approvedByEmail = session?.user?.email || undefined;
    tx.approvedAt = new Date();
    tx.isLocked = true;
    if (decision === 'rejected' && rejectionReason) {
      tx.rejectionReason = String(rejectionReason).trim();
    }
    await tx.save();

    if (decision === 'approved') {
      await applyApprovedPartnerTransaction(tx);
    }

    await logActivity({
      userId: (session?.user as any)?.id,
      userEmail: session?.user?.email || undefined,
      role: getEffectiveRole(session),
      action: decision === 'approved' ? 'APPROVE_PARTNER_TX' : 'REJECT_PARTNER_TX',
      resource: 'PartnerTransaction',
      resourceId: String(tx._id),
      details: {
        transactionCode: tx.transactionCode,
        partnerName: tx.partnerName,
        amount: tx.amount,
        decision,
        rejectionReason: tx.rejectionReason,
      },
    });

    return NextResponse.json({ success: true, transaction: tx });
  } catch (err: any) {
    console.error('[PartnerTransaction Approve] Error:', err);
    return NextResponse.json({ error: err?.message || 'Approval action failed' }, { status: 500 });
  }
}
