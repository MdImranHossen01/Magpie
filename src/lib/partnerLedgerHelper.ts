import Partner from '@/models/Partner';
import PartnerShareHistory from '@/models/PartnerShareHistory';
import { PartnerTransactionType } from '@/models/PartnerTransaction';
import LedgerAccount from '@/models/LedgerAccount';
import LedgerTransaction from '@/models/LedgerTransaction';

export async function applyApprovedPartnerTransaction(tx: any) {
  const incFields: Record<string, number> = {};

  switch (tx.transactionType as PartnerTransactionType) {
    case 'initial_investment':
    case 'additional_investment':
      incFields.capitalBalance = tx.amount;
      incFields.totalInvested = tx.amount;
      break;
    case 'capital_withdrawal':
    case 'capital_return':
      incFields.capitalBalance = -tx.amount;
      incFields.totalCapitalWithdrawn = tx.amount;
      break;
    case 'profit_distribution':
      incFields.totalProfitEarned = tx.amount;
      break;
    case 'profit_payout':
      incFields.totalProfitPaid = tx.amount;
      break;
    case 'loss_allocation':
      incFields.totalLossAllocated = tx.amount;
      break;
    case 'partner_loan_in':
      incFields.loanBalance = tx.amount;
      break;
    case 'partner_loan_repayment':
      incFields.loanBalance = -tx.amount;
      break;
  }

  if (Object.keys(incFields).length > 0) {
    await Partner.updateOne({ _id: tx.partnerId }, { $inc: incFields });
  }

  // Reflect cash/bank movement in LedgerAccount (Capital/Loan/Payouts never count as business profit)
  if (tx.ledgerAccountId) {
    const delta = tx.direction === 'in' ? tx.amount : -tx.amount;
    const updatedAcc = await LedgerAccount.findOneAndUpdate(
      { _id: tx.ledgerAccountId },
      { $inc: { currentBalance: delta } },
      { new: true }
    );

    if (updatedAcc) {
      await LedgerTransaction.create({
        account: updatedAcc._id,
        date: tx.effectiveDate || new Date(),
        description: `[Partner ${String(tx.ledgerType).toUpperCase()}] ${tx.partnerName}: ${tx.description}`,
        type: tx.direction === 'in' ? 'credit' : 'debit',
        amount: tx.amount,
        reference: tx.transactionCode,
        balanceAfter: updatedAcc.currentBalance,
        resellerId: null,
      });
    }
  }
}

/**
 * Resolves the exact PartnerShareHistory snapshot effective on `targetDate`.
 * Ensures adding new partners or changing future ratios NEVER alters historical periods.
 */
export async function resolveShareSnapshotForDate(targetDate: Date) {
  const snapshot = await PartnerShareHistory.findOne({
    effectiveDate: { $lte: targetDate },
  })
    .sort({ effectiveDate: -1, createdAt: -1 })
    .lean();

  if (snapshot) return snapshot;

  // Fallback to current active partners if no history snapshot exists prior to targetDate
  const activePartners = await Partner.find({ status: 'active' }).lean();
  const totalProfit = activePartners.reduce((s, p) => s + (p.profitSharePercent || 0), 0);
  const totalLoss = activePartners.reduce((s, p) => s + (p.lossSharePercent || 0), 0);

  if (activePartners.length === 0 || Math.abs(totalProfit - 100) > 0.01) {
    return null;
  }

  return {
    _id: null,
    effectiveDate: targetDate,
    totalProfitPercent: totalProfit,
    totalLossPercent: totalLoss,
    shares: activePartners.map((p) => ({
      partnerId: p._id,
      partnerCode: p.partnerCode,
      partnerName: p.name,
      profitSharePercent: p.profitSharePercent,
      lossSharePercent: p.lossSharePercent || p.profitSharePercent,
    })),
  };
}
