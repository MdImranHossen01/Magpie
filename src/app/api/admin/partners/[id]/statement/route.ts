import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import Partner from '@/models/Partner';
import PartnerTransaction from '@/models/PartnerTransaction';
import PartnerShareHistory from '@/models/PartnerShareHistory';
import { validateCapitalReturnSafety } from '@/lib/partnerLedgerHelper';
import { canViewPartners, getEffectiveRole } from '@/lib/magpiePermissions';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!canViewPartners(session)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await dbConnect();
  const { id } = await context.params;
  const partner = await Partner.findById(id).lean();
  if (!partner) {
    return NextResponse.json({ error: 'Partner not found' }, { status: 404 });
  }

  const role = getEffectiveRole(session);
  if (role === 'partner' && partner.email?.toLowerCase() !== session?.user?.email?.toLowerCase()) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const [transactions, shareHistory, liquiditySummary] = await Promise.all([
    PartnerTransaction.find({ partnerId: partner._id, approvalStatus: 'approved' })
      .sort({ effectiveDate: 1, createdAt: 1 })
      .lean(),
    PartnerShareHistory.find({ 'shares.partnerId': partner._id })
      .sort({ effectiveDate: -1 })
      .lean(),
    validateCapitalReturnSafety(String(partner._id), 0),
  ]);

  let capitalRunning = 0;
  const capitalStatement = transactions
    .filter((t) =>
      ['initial_investment', 'additional_investment', 'capital_withdrawal', 'capital_return'].includes(
        t.transactionType
      )
    )
    .map((t) => {
      const delta = t.direction === 'in' ? t.amount : -t.amount;
      capitalRunning = Number((capitalRunning + delta).toFixed(2));
      return {
        transactionCode: t.transactionCode,
        date: t.effectiveDate,
        type: t.transactionType,
        description: t.description,
        inAmount: t.direction === 'in' ? t.amount : 0,
        outAmount: t.direction === 'out' ? t.amount : 0,
        runningBalance: capitalRunning,
      };
    });

  let profitRunning = 0;
  const profitStatement = transactions
    .filter((t) => ['profit_distribution', 'profit_payout', 'loss_allocation'].includes(t.transactionType))
    .map((t) => {
      const delta = t.transactionType === 'profit_distribution' ? t.amount : -t.amount;
      profitRunning = Number((profitRunning + delta).toFixed(2));
      return {
        transactionCode: t.transactionCode,
        date: t.effectiveDate,
        type: t.transactionType,
        description: t.description,
        earned: t.transactionType === 'profit_distribution' ? t.amount : 0,
        paidOrLoss: t.transactionType !== 'profit_distribution' ? t.amount : 0,
        runningBalance: profitRunning,
      };
    });

  let loanRunning = 0;
  const loanStatement = transactions
    .filter((t) => ['partner_loan_in', 'partner_loan_repayment'].includes(t.transactionType))
    .map((t) => {
      const delta = t.transactionType === 'partner_loan_in' ? t.amount : -t.amount;
      loanRunning = Number((loanRunning + delta).toFixed(2));
      return {
        transactionCode: t.transactionCode,
        date: t.effectiveDate,
        type: t.transactionType,
        description: t.description,
        loanIn: t.transactionType === 'partner_loan_in' ? t.amount : 0,
        repaid: t.transactionType === 'partner_loan_repayment' ? t.amount : 0,
        runningBalance: loanRunning,
      };
    });

  return NextResponse.json({
    success: true,
    partner,
    capitalStatement,
    profitStatement,
    loanStatement,
    shareHistory,
    liquiditySummary,
  });
}
