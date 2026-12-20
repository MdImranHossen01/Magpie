import Partner from '@/models/Partner';
import PartnerShareHistory from '@/models/PartnerShareHistory';
import { PartnerTransactionType } from '@/models/PartnerTransaction';
import LedgerAccount from '@/models/LedgerAccount';
import LedgerTransaction from '@/models/LedgerTransaction';
import CorporateOrder from '@/models/CorporateOrder';
import BusinessLoan from '@/models/BusinessLoan';
import { postJournalEntry } from '@/lib/doubleEntryAccounting';

/**
 * Validates whether a Partner Capital Return / Withdrawal is safe with respect to
 * Partner Capital Balance, Outstanding Business Liabilities, and Available Cash Flow.
 */
export async function validateCapitalReturnSafety(partnerId: string, amount: number) {
  const [partner, accounts, openOrders, activeLoans] = await Promise.all([
    Partner.findById(partnerId).lean(),
    LedgerAccount.find({ resellerId: null }).lean(),
    CorporateOrder.find({ status: { $nin: ['Cancelled'] } })
      .select('supplierPayable customerAdvance status')
      .lean(),
    BusinessLoan.find({ status: 'Active' }).select('dueAmount').lean(),
  ]);

  if (!partner) {
    throw new Error('Partner not found');
  }

  const partnerCapitalBalance = Number(partner.capitalBalance || 0);
  const availableCash = Number(
    accounts.reduce((s, a: any) => s + (Number(a.currentBalance) || 0), 0).toFixed(2)
  );
  const supplierPayables = openOrders.reduce((s, o: any) => s + (Number(o.supplierPayable) || 0), 0);
  const unearnedCustomerAdvances = openOrders
    .filter((o: any) => !['Delivered', 'Completed'].includes(o.status))
    .reduce((s, o: any) => s + (Number(o.customerAdvance) || 0), 0);
  const businessLoanDue = activeLoans.reduce((s, l: any) => s + (Number(l.dueAmount) || 0), 0);
  const outstandingLiabilities = Number(
    (supplierPayables + unearnedCustomerAdvances + businessLoanDue).toFixed(2)
  );

  const cashAfterReturn = Number((availableCash - amount).toFixed(2));
  const netLiquidityAfterLiabilities = Number((cashAfterReturn - outstandingLiabilities).toFixed(2));

  const warnings: string[] = [];
  if (amount > partnerCapitalBalance + 0.01) {
    warnings.push(
      `Requested return (৳${amount.toLocaleString()}) exceeds partner's available capital balance (৳${partnerCapitalBalance.toLocaleString()}).`
    );
  }
  if (cashAfterReturn < 0) {
    warnings.push(
      `Insufficient business cash/bank liquidity: available ৳${availableCash.toLocaleString()}, shortfall ৳${Math.abs(cashAfterReturn).toLocaleString()}.`
    );
  }
  if (netLiquidityAfterLiabilities < 0) {
    warnings.push(
      `Outstanding liabilities (৳${outstandingLiabilities.toLocaleString()} = Payables + Loans + Advances) exceed remaining cash (৳${cashAfterReturn.toLocaleString()}).`
    );
  }

  return {
    safe: warnings.length === 0,
    partnerCapitalBalance,
    availableCash,
    outstandingLiabilities,
    breakdown: {
      supplierPayables: Number(supplierPayables.toFixed(2)),
      unearnedCustomerAdvances: Number(unearnedCustomerAdvances.toFixed(2)),
      businessLoanDue: Number(businessLoanDue.toFixed(2)),
    },
    cashAfterReturn,
    netLiquidityAfterLiabilities,
    warnings,
  };
}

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
  let cashAccountCode = '1010';
  if (tx.ledgerAccountId) {
    const delta = tx.direction === 'in' ? tx.amount : -tx.amount;
    const updatedAcc = await LedgerAccount.findOneAndUpdate(
      { _id: tx.ledgerAccountId },
      { $inc: { currentBalance: delta } },
      { new: true }
    );

    if (updatedAcc) {
      if (updatedAcc.category === 'Bank') cashAccountCode = '1020';
      else if (updatedAcc.category === 'MFS') cashAccountCode = '1030';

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

  // Automatically post corresponding Double-Entry Journal in Chart of Accounts
  try {
    const type = tx.transactionType as PartnerTransactionType;
    if (type === 'initial_investment' || type === 'additional_investment') {
      await postJournalEntry({
        date: tx.effectiveDate || new Date(),
        entryType: 'partner_capital',
        description: `Partner Capital Investment (${tx.partnerName}): ${tx.description}`,
        referenceType: 'PartnerTransaction',
        referenceId: String(tx._id),
        referenceCode: tx.transactionCode,
        lines: [
          { accountCode: cashAccountCode, debit: tx.amount, partnerId: String(tx.partnerId) },
          { accountCode: '3010', credit: tx.amount, partnerId: String(tx.partnerId) },
        ],
        createdByEmail: tx.approvedByEmail || tx.requestedByEmail,
      });
    } else if (type === 'capital_return' || type === 'capital_withdrawal') {
      await postJournalEntry({
        date: tx.effectiveDate || new Date(),
        entryType: 'partner_capital',
        description: `Partner Capital Return (${tx.partnerName}): ${tx.description}`,
        referenceType: 'PartnerTransaction',
        referenceId: String(tx._id),
        referenceCode: tx.transactionCode,
        lines: [
          { accountCode: '3010', debit: tx.amount, partnerId: String(tx.partnerId) },
          { accountCode: cashAccountCode, credit: tx.amount, partnerId: String(tx.partnerId) },
        ],
        createdByEmail: tx.approvedByEmail || tx.requestedByEmail,
      });
    } else if (type === 'profit_payout') {
      await postJournalEntry({
        date: tx.effectiveDate || new Date(),
        entryType: 'partner_profit',
        description: `Partner Profit Payout (${tx.partnerName}): ${tx.description}`,
        referenceType: 'PartnerTransaction',
        referenceId: String(tx._id),
        referenceCode: tx.transactionCode,
        lines: [
          { accountCode: '3050', debit: tx.amount, partnerId: String(tx.partnerId) },
          { accountCode: cashAccountCode, credit: tx.amount, partnerId: String(tx.partnerId) },
        ],
        createdByEmail: tx.approvedByEmail || tx.requestedByEmail,
      });
    } else if (type === 'partner_loan_in') {
      await postJournalEntry({
        date: tx.effectiveDate || new Date(),
        entryType: 'partner_loan',
        description: `Partner Personal Loan In (${tx.partnerName}): ${tx.description}`,
        referenceType: 'PartnerTransaction',
        referenceId: String(tx._id),
        referenceCode: tx.transactionCode,
        lines: [
          { accountCode: cashAccountCode, debit: tx.amount, partnerId: String(tx.partnerId) },
          { accountCode: '2250', credit: tx.amount, partnerId: String(tx.partnerId) },
        ],
        createdByEmail: tx.approvedByEmail || tx.requestedByEmail,
      });
    } else if (type === 'partner_loan_repayment') {
      await postJournalEntry({
        date: tx.effectiveDate || new Date(),
        entryType: 'partner_loan',
        description: `Partner Personal Loan Repayment (${tx.partnerName}): ${tx.description}`,
        referenceType: 'PartnerTransaction',
        referenceId: String(tx._id),
        referenceCode: tx.transactionCode,
        lines: [
          { accountCode: '2250', debit: tx.amount, partnerId: String(tx.partnerId) },
          { accountCode: cashAccountCode, credit: tx.amount, partnerId: String(tx.partnerId) },
        ],
        createdByEmail: tx.approvedByEmail || tx.requestedByEmail,
      });
    }
  } catch (err) {
    console.error('[PartnerLedgerHelper] Double-entry journal sync warning:', err);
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

/**
 * Calculates Pro-rata Partner Profit/Loss Allocations respecting each partner's
 * `joinedDate`, `inactiveDate` (Retirement/Exit Date), and `effectiveDateMode` policy.
 */
export async function calculateProRataPartnerAllocations(params: {
  fromDate: Date;
  toDate: Date;
  effectiveDate: Date;
  netProfitOrLoss: number;
  effectiveDateMode?: 'joining_date' | 'next_accounting_period';
}) {
  const { fromDate, toDate, effectiveDate, netProfitOrLoss, effectiveDateMode = 'joining_date' } = params;
  const snapshot = await resolveShareSnapshotForDate(effectiveDate);
  if (!snapshot || !snapshot.shares || snapshot.shares.length === 0) {
    return { snapshot: null, allocations: [] };
  }

  const partnerIds = snapshot.shares.map((s: any) => s.partnerId);
  const partnerDocs = await Partner.find({ _id: { $in: partnerIds } })
    .select('joinedDate inactiveDate status')
    .lean();
  const partnerMap = new Map(partnerDocs.map((p) => [String(p._id), p]));

  const isLoss = netProfitOrLoss < 0;
  const absAmount = Math.abs(netProfitOrLoss);
  const periodStartMs = fromDate.getTime();
  const periodEndMs = toDate.getTime();
  const totalPeriodDays = Math.max(1, Math.ceil((periodEndMs - periodStartMs) / 86400000));

  const weighted = snapshot.shares.map((s: any) => {
    const basePct = isLoss ? s.lossSharePercent : s.profitSharePercent;
    const doc = partnerMap.get(String(s.partnerId));
    const joinedMs = doc?.joinedDate ? new Date(doc.joinedDate).getTime() : periodStartMs;
    const exitMs = doc?.inactiveDate ? new Date(doc.inactiveDate).getTime() : periodEndMs;

    // Policy: if 'next_accounting_period' and partner joined AFTER period started, they wait until next period
    let activeDays = 0;
    if (effectiveDateMode === 'next_accounting_period' && joinedMs > periodStartMs) {
      activeDays = 0;
    } else {
      const effStart = Math.max(periodStartMs, joinedMs);
      const effEnd = Math.min(periodEndMs, exitMs);
      activeDays = effEnd >= effStart ? Math.max(1, Math.ceil((effEnd - effStart) / 86400000)) : 0;
    }

    const activeFraction = Math.min(1, activeDays / totalPeriodDays);
    const weight = basePct * activeFraction;

    return {
      partnerId: s.partnerId,
      partnerCode: s.partnerCode,
      partnerName: s.partnerName,
      basePct,
      activeDays,
      totalPeriodDays,
      weight,
    };
  });

  const totalWeight = weighted.reduce((sum, w) => sum + w.weight, 0);

  const allocations = weighted.map((w) => {
    const effectivePct =
      totalWeight > 0 ? Number(((w.weight / totalWeight) * 100).toFixed(2)) : 0;
    const amount = Number(((absAmount * effectivePct) / 100).toFixed(2));
    return {
      partnerId: w.partnerId,
      partnerCode: w.partnerCode,
      partnerName: w.partnerName,
      sharePercent: effectivePct,
      amount: isLoss ? -amount : amount,
    };
  });

  return { snapshot, allocations };
}
