import mongoose from 'mongoose';
import ChartOfAccount, { COAAccountType, COASubType } from '@/models/ChartOfAccount';
import JournalEntry, { IJournalLine, JournalEntryType } from '@/models/JournalEntry';
import FiscalYearClose from '@/models/FiscalYearClose';
import { generateCode } from '@/lib/magpiePermissions';
import { logActivity } from '@/lib/activityLogger';

export interface DefaultCOADefinition {
  code: string;
  name: string;
  type: COAAccountType;
  subType: COASubType;
  normalBalance: 'debit' | 'credit';
  description: string;
}

export const DEFAULT_MAGPIE_COA: DefaultCOADefinition[] = [
  // Assets (1000 - 1999)
  { code: '1010', name: 'Cash in Hand', type: 'asset', subType: 'cash', normalBalance: 'debit', description: 'Physical cash on hand' },
  { code: '1020', name: 'Bank Accounts', type: 'asset', subType: 'bank', normalBalance: 'debit', description: 'Corporate bank accounts' },
  { code: '1030', name: 'MFS Accounts (bKash/Nagad)', type: 'asset', subType: 'mfs', normalBalance: 'debit', description: 'Mobile financial services wallets' },
  { code: '1100', name: 'Accounts Receivable (Customers)', type: 'asset', subType: 'receivable', normalBalance: 'debit', description: 'Amounts due from corporate clients' },
  { code: '1150', name: 'Supplier Advance', type: 'asset', subType: 'supplier_advance', normalBalance: 'debit', description: 'Advance payments made to suppliers' },
  { code: '1200', name: 'Inventory / Gift Stock', type: 'asset', subType: 'inventory', normalBalance: 'debit', description: 'Corporate gift items stock' },
  { code: '1500', name: 'Office Equipment & Fixed Assets', type: 'asset', subType: 'fixed_asset', normalBalance: 'debit', description: 'Long-term business equipment and furniture' },

  // Liabilities (2000 - 2999)
  { code: '2010', name: 'Accounts Payable (Suppliers)', type: 'liability', subType: 'payable', normalBalance: 'credit', description: 'Amounts owed to suppliers/vendors' },
  { code: '2050', name: 'Customer Advance / Unearned Revenue', type: 'liability', subType: 'customer_advance', normalBalance: 'credit', description: 'Advance deposits received from customers before delivery' },
  { code: '2100', name: 'VAT & Tax Payable', type: 'liability', subType: 'tax_payable', normalBalance: 'credit', description: 'Collected VAT/AIT payable to government' },
  { code: '2200', name: 'Business Loans Payable', type: 'liability', subType: 'business_loan', normalBalance: 'credit', description: 'External bank or institutional business loans' },
  { code: '2250', name: 'Partner Personal Loans Payable', type: 'liability', subType: 'partner_loan', normalBalance: 'credit', description: 'Personal loans provided by partners to business' },

  // Equity (3000 - 3999)
  { code: '3010', name: 'Partner Capital', type: 'equity', subType: 'partner_capital', normalBalance: 'credit', description: 'Total capital invested by partners' },
  { code: '3050', name: 'Partner Drawings / Profit Payouts', type: 'equity', subType: 'partner_capital', normalBalance: 'debit', description: 'Profit withdrawals paid to partners' },
  { code: '3100', name: 'Retained Earnings', type: 'equity', subType: 'retained_earnings', normalBalance: 'credit', description: 'Accumulated undistributed business profit/loss' },
  { code: '3900', name: 'Opening Balance Equity', type: 'equity', subType: 'other', normalBalance: 'credit', description: 'Offset account used when posting initial opening balances' },

  // Revenue (4000 - 4999)
  { code: '4010', name: 'Corporate Gift Sales Revenue', type: 'revenue', subType: 'sales_revenue', normalBalance: 'credit', description: 'Revenue from corporate gift orders' },
  { code: '4020', name: 'Other Operating Income', type: 'revenue', subType: 'other_income', normalBalance: 'credit', description: 'Miscellaneous business income' },

  // Expenses (5000 - 5999)
  { code: '5010', name: 'Cost of Goods Sold (COGS)', type: 'expense', subType: 'cogs', normalBalance: 'debit', description: 'Direct purchase cost of gift items' },
  { code: '5020', name: 'Order Direct Expenses (Design/Print/Pack/Transport)', type: 'expense', subType: 'order_expense', normalBalance: 'debit', description: 'Direct order fulfillment expenses' },
  { code: '5100', name: 'Operating & Administrative Expenses', type: 'expense', subType: 'operating_expense', normalBalance: 'debit', description: 'Rent, salaries, utilities, marketing, and office overhead' },
  { code: '5200', name: 'VAT / Tax Expense', type: 'expense', subType: 'tax_expense', normalBalance: 'debit', description: 'Non-recoverable tax/VAT expenses' },
];

export function getNormalBalance(type: COAAccountType): 'debit' | 'credit' {
  return type === 'asset' || type === 'expense' ? 'debit' : 'credit';
}

export function computeBalanceDelta(
  normalBalance: 'debit' | 'credit',
  debit: number,
  credit: number
): number {
  return normalBalance === 'debit' ? debit - credit : credit - debit;
}

export async function ensureDefaultChartOfAccounts() {
  const existingCount = await ChartOfAccount.countDocuments();
  if (existingCount >= DEFAULT_MAGPIE_COA.length) {
    return;
  }

  for (const item of DEFAULT_MAGPIE_COA) {
    await ChartOfAccount.updateOne(
      { code: item.code },
      {
        $setOnInsert: {
          code: item.code,
          name: item.name,
          type: item.type,
          subType: item.subType,
          normalBalance: item.normalBalance,
          openingBalance: 0,
          currentBalance: 0,
          isSystem: true,
          isActive: true,
          description: item.description,
        },
      },
      { upsert: true }
    );
  }
}

export async function isFiscalYearClosed(date: Date): Promise<boolean> {
  const fy = date.getFullYear();
  const closed = await FiscalYearClose.findOne({ fiscalYear: fy, isClosed: true }).lean();
  return Boolean(closed);
}

export interface PostJournalLineInput {
  accountId?: string;
  accountCode?: string;
  debit?: number;
  credit?: number;
  memo?: string;
  partnerId?: string | null;
  orderId?: string | null;
}

export interface PostJournalParams {
  date?: Date | string;
  entryType?: JournalEntryType;
  description: string;
  referenceType?: string;
  referenceId?: string;
  referenceCode?: string;
  lines: PostJournalLineInput[];
  createdBy?: string | null;
  createdByEmail?: string;
  bypassYearCloseCheck?: boolean;
}

export async function postJournalEntry(params: PostJournalParams) {
  await ensureDefaultChartOfAccounts();

  const entryDate = params.date ? new Date(params.date) : new Date();
  if (Number.isNaN(entryDate.getTime())) {
    throw new Error('Invalid journal entry date');
  }

  const fiscalYear = entryDate.getFullYear();
  if (!params.bypassYearCloseCheck) {
    const locked = await isFiscalYearClosed(entryDate);
    if (locked) {
      throw new Error(`Fiscal Year ${fiscalYear} is closed and locked. Post an adjustment in an open period.`);
    }
  }

  if (!Array.isArray(params.lines) || params.lines.length < 2) {
    throw new Error('A double-entry journal must contain at least 2 lines.');
  }

  const resolvedLines: IJournalLine[] = [];
  let totalDebit = 0;
  let totalCredit = 0;

  for (const raw of params.lines) {
    const debit = Number((Number(raw.debit) || 0).toFixed(2));
    const credit = Number((Number(raw.credit) || 0).toFixed(2));
    if (debit < 0 || credit < 0) {
      throw new Error('Debit and credit amounts must be non-negative.');
    }
    if (debit === 0 && credit === 0) {
      continue;
    }
    if (debit > 0 && credit > 0) {
      throw new Error('A single journal line cannot have both debit and credit values.');
    }

    const account = raw.accountId
      ? await ChartOfAccount.findById(raw.accountId).lean()
      : raw.accountCode
      ? await ChartOfAccount.findOne({ code: raw.accountCode }).lean()
      : null;

    if (!account) {
      throw new Error(`Chart of Account not found (${raw.accountCode || raw.accountId})`);
    }
    if (!account.isActive) {
      throw new Error(`Account ${account.code} (${account.name}) is inactive.`);
    }

    totalDebit += debit;
    totalCredit += credit;

    resolvedLines.push({
      accountId: account._id as mongoose.Types.ObjectId,
      accountCode: account.code,
      accountName: account.name,
      accountType: account.type,
      debit,
      credit,
      memo: raw.memo?.trim() || undefined,
      partnerId: raw.partnerId ? new mongoose.Types.ObjectId(raw.partnerId) : null,
      orderId: raw.orderId ? new mongoose.Types.ObjectId(raw.orderId) : null,
    });
  }

  totalDebit = Number(totalDebit.toFixed(2));
  totalCredit = Number(totalCredit.toFixed(2));

  if (resolvedLines.length < 2 || totalDebit <= 0) {
    throw new Error('Journal entry must have at least 2 non-zero lines.');
  }
  if (Math.abs(totalDebit - totalCredit) > 0.005) {
    throw new Error(
      `Unbalanced double-entry journal: Total Debit (${totalDebit.toFixed(2)}) must equal Total Credit (${totalCredit.toFixed(2)}).`
    );
  }

  const entryCode = generateCode('JRN');

  const executeWrite = async (session?: mongoose.ClientSession) => {
    const opts = session ? { session } : undefined;
    const createdArr = await JournalEntry.create(
      [
        {
          entryCode,
          date: entryDate,
          fiscalYear,
          entryType: params.entryType || 'manual',
          description: params.description.trim(),
          referenceType: params.referenceType,
          referenceId: params.referenceId,
          referenceCode: params.referenceCode,
          lines: resolvedLines,
          totalDebit,
          totalCredit,
          status: 'posted',
          isLocked: true,
          createdBy: params.createdBy ? new mongoose.Types.ObjectId(params.createdBy) : null,
          createdByEmail: params.createdByEmail,
        },
      ],
      opts
    );

    // Update each COA balance atomically
    for (const line of resolvedLines) {
      const normal = getNormalBalance(line.accountType);
      const delta = computeBalanceDelta(normal, line.debit, line.credit);
      const incObj: Record<string, number> = { currentBalance: delta };
      if (params.entryType === 'opening_balance') {
        incObj.openingBalance = delta;
      }
      await ChartOfAccount.updateOne({ _id: line.accountId }, { $inc: incObj }, opts);
    }

    return createdArr[0];
  };

  let createdEntry;
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      createdEntry = await executeWrite(session);
    });
  } catch (err: any) {
    // Graceful fallback if local MongoDB is standalone (no replica set)
    const msg = String(err?.message || '');
    if (msg.includes('Transaction numbers are only allowed on a replica set')) {
      createdEntry = await executeWrite(undefined);
    } else {
      throw err;
    }
  } finally {
    await session.endSession();
  }

  await logActivity({
    userId: params.createdBy || undefined,
    userEmail: params.createdByEmail,
    action: 'POST_JOURNAL_ENTRY',
    resource: 'JournalEntry',
    resourceId: String((createdEntry as any)?._id),
    details: {
      entryCode,
      entryType: params.entryType || 'manual',
      totalDebit,
      totalCredit,
      description: params.description,
    },
  });

  return createdEntry;
}

export async function reverseJournalEntry(
  entryId: string,
  reason: string,
  actor: { userId?: string | null; userEmail?: string }
) {
  if (!reason?.trim()) {
    throw new Error('A mandatory reason is required to reverse a posted journal entry.');
  }

  const original = await JournalEntry.findById(entryId);
  if (!original) {
    throw new Error('Journal entry not found');
  }
  if (original.status === 'reversed') {
    throw new Error('This journal entry has already been reversed.');
  }

  const reversalLines: PostJournalLineInput[] = original.lines.map((l) => ({
    accountId: String(l.accountId),
    debit: l.credit,
    credit: l.debit,
    memo: `Reversal of ${original.entryCode}: ${l.memo || original.description}`,
    partnerId: l.partnerId ? String(l.partnerId) : null,
    orderId: l.orderId ? String(l.orderId) : null,
  }));

  const reversalEntry: any = await postJournalEntry({
    date: new Date(),
    entryType: 'reversal',
    description: `REVERSAL [${original.entryCode}]: ${reason.trim()}`,
    referenceType: 'JournalEntry',
    referenceId: String(original._id),
    referenceCode: original.entryCode,
    lines: reversalLines,
    createdBy: actor.userId,
    createdByEmail: actor.userEmail,
  });

  await JournalEntry.updateOne(
    { _id: reversalEntry._id },
    { $set: { reversesEntryId: original._id, reversalReason: reason.trim() } }
  );

  original.status = 'reversed';
  original.reversedByEntryId = reversalEntry._id;
  original.reversalReason = reason.trim();
  await original.save();

  await logActivity({
    userId: actor.userId || undefined,
    userEmail: actor.userEmail,
    action: 'REVERSE_JOURNAL_ENTRY',
    resource: 'JournalEntry',
    resourceId: String(original._id),
    details: {
      originalCode: original.entryCode,
      reversalCode: reversalEntry.entryCode,
      reason: reason.trim(),
    },
  });

  return reversalEntry;
}

export async function computeFinancialStatements(options: {
  fromDate?: Date;
  toDate?: Date;
  asOfDate?: Date;
}) {
  await ensureDefaultChartOfAccounts();

  const now = new Date();
  const fromDate = options.fromDate || new Date(now.getFullYear(), 0, 1);
  const toDate = options.toDate || new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
  const asOfDate = options.asOfDate || toDate;

  const [accounts, periodJournals, cumulativeJournals] = await Promise.all([
    ChartOfAccount.find().sort({ code: 1 }).lean(),
    JournalEntry.find({
      date: { $gte: fromDate, $lte: toDate },
      entryType: { $ne: 'year_closing' },
    }).lean(),
    JournalEntry.find({
      date: { $lte: asOfDate },
    }).lean(),
  ]);

  // 1. Cumulative balances up to asOfDate (for Trial Balance & Balance Sheet)
  const cumMap = new Map<string, { debit: number; credit: number }>();
  for (const j of cumulativeJournals) {
    for (const line of j.lines) {
      const id = String(line.accountId);
      const cur = cumMap.get(id) || { debit: 0, credit: 0 };
      cur.debit += line.debit || 0;
      cur.credit += line.credit || 0;
      cumMap.set(id, cur);
    }
  }

  // 2. Period balances (for P&L & Cash Flow)
  const periodMap = new Map<string, { debit: number; credit: number }>();
  for (const j of periodJournals) {
    for (const line of j.lines) {
      const id = String(line.accountId);
      const cur = periodMap.get(id) || { debit: 0, credit: 0 };
      cur.debit += line.debit || 0;
      cur.credit += line.credit || 0;
      periodMap.set(id, cur);
    }
  }

  // Trial Balance
  const trialBalanceRows = accounts
    .map((acc) => {
      const sums = cumMap.get(String(acc._id)) || { debit: 0, credit: 0 };
      const net = Number((sums.debit - sums.credit).toFixed(2));
      return {
        accountId: String(acc._id),
        code: acc.code,
        name: acc.name,
        type: acc.type,
        subType: acc.subType,
        totalDebit: Number(sums.debit.toFixed(2)),
        totalCredit: Number(sums.credit.toFixed(2)),
        debitBalance: net > 0 ? net : 0,
        creditBalance: net < 0 ? Math.abs(net) : 0,
      };
    })
    .filter((r) => r.totalDebit > 0 || r.totalCredit > 0);

  const tbTotalDebit = Number(
    trialBalanceRows.reduce((s, r) => s + r.debitBalance, 0).toFixed(2)
  );
  const tbTotalCredit = Number(
    trialBalanceRows.reduce((s, r) => s + r.creditBalance, 0).toFixed(2)
  );

  // Profit & Loss Statement (Period)
  const revenueItems = accounts
    .filter((a) => a.type === 'revenue')
    .map((a) => {
      const sums = periodMap.get(String(a._id)) || { debit: 0, credit: 0 };
      const amount = Number((sums.credit - sums.debit).toFixed(2));
      return { code: a.code, name: a.name, subType: a.subType, amount };
    })
    .filter((i) => Math.abs(i.amount) > 0.001);

  const expenseItems = accounts
    .filter((a) => a.type === 'expense')
    .map((a) => {
      const sums = periodMap.get(String(a._id)) || { debit: 0, credit: 0 };
      const amount = Number((sums.debit - sums.credit).toFixed(2));
      return { code: a.code, name: a.name, subType: a.subType, amount };
    })
    .filter((i) => Math.abs(i.amount) > 0.001);

  const totalRevenue = Number(revenueItems.reduce((s, i) => s + i.amount, 0).toFixed(2));
  const totalExpense = Number(expenseItems.reduce((s, i) => s + i.amount, 0).toFixed(2));
  const netProfit = Number((totalRevenue - totalExpense).toFixed(2));

  // Balance Sheet (As of Date)
  const assetItems = accounts
    .filter((a) => a.type === 'asset')
    .map((a) => {
      const sums = cumMap.get(String(a._id)) || { debit: 0, credit: 0 };
      const balance = Number((sums.debit - sums.credit).toFixed(2));
      return { code: a.code, name: a.name, subType: a.subType, balance };
    })
    .filter((i) => Math.abs(i.balance) > 0.001);

  const liabilityItems = accounts
    .filter((a) => a.type === 'liability')
    .map((a) => {
      const sums = cumMap.get(String(a._id)) || { debit: 0, credit: 0 };
      const balance = Number((sums.credit - sums.debit).toFixed(2));
      return { code: a.code, name: a.name, subType: a.subType, balance };
    })
    .filter((i) => Math.abs(i.balance) > 0.001);

  const equityItems = accounts
    .filter((a) => a.type === 'equity')
    .map((a) => {
      const sums = cumMap.get(String(a._id)) || { debit: 0, credit: 0 };
      const balance = Number((sums.credit - sums.debit).toFixed(2));
      return { code: a.code, name: a.name, subType: a.subType, balance };
    })
    .filter((i) => Math.abs(i.balance) > 0.001);

  // Unclosed cumulative net income (Revenue - Expense up to asOfDate)
  const cumRev = accounts
    .filter((a) => a.type === 'revenue')
    .reduce((s, a) => {
      const sums = cumMap.get(String(a._id)) || { debit: 0, credit: 0 };
      return s + (sums.credit - sums.debit);
    }, 0);
  const cumExp = accounts
    .filter((a) => a.type === 'expense')
    .reduce((s, a) => {
      const sums = cumMap.get(String(a._id)) || { debit: 0, credit: 0 };
      return s + (sums.debit - sums.credit);
    }, 0);
  const currentPeriodEarnings = Number((cumRev - cumExp).toFixed(2));

  const totalAssets = Number(assetItems.reduce((s, i) => s + i.balance, 0).toFixed(2));
  const totalLiabilities = Number(liabilityItems.reduce((s, i) => s + i.balance, 0).toFixed(2));
  const totalEquityBase = Number(equityItems.reduce((s, i) => s + i.balance, 0).toFixed(2));
  const totalEquity = Number((totalEquityBase + currentPeriodEarnings).toFixed(2));

  // Cash Flow Statement (Direct method from Cash/Bank/MFS movements in period)
  const cashAccountIds = new Set(
    accounts
      .filter((a) => a.subType === 'cash' || a.subType === 'bank' || a.subType === 'mfs')
      .map((a) => String(a._id))
  );

  let operatingInflow = 0;
  let operatingOutflow = 0;
  let investingInflow = 0;
  let investingOutflow = 0;
  let financingInflow = 0;
  let financingOutflow = 0;

  for (const j of periodJournals) {
    const cashNet = j.lines
      .filter((l) => cashAccountIds.has(String(l.accountId)))
      .reduce((s, l) => s + ((l.debit || 0) - (l.credit || 0)), 0);

    if (Math.abs(cashNet) < 0.005) continue;

    const isFinancing =
      j.entryType === 'partner_capital' ||
      j.entryType === 'partner_profit' ||
      j.entryType === 'partner_loan' ||
      j.lines.some((l) => l.accountType === 'equity' || l.accountCode === '2200' || l.accountCode === '2250');
    const isInvesting = j.lines.some((l) => l.accountCode === '1500');

    if (isFinancing) {
      if (cashNet > 0) financingInflow += cashNet;
      else financingOutflow += Math.abs(cashNet);
    } else if (isInvesting) {
      if (cashNet > 0) investingInflow += cashNet;
      else investingOutflow += Math.abs(cashNet);
    } else {
      if (cashNet > 0) operatingInflow += cashNet;
      else operatingOutflow += Math.abs(cashNet);
    }
  }

  const netOperatingCash = Number((operatingInflow - operatingOutflow).toFixed(2));
  const netInvestingCash = Number((investingInflow - investingOutflow).toFixed(2));
  const netFinancingCash = Number((financingInflow - financingOutflow).toFixed(2));
  const netCashChange = Number((netOperatingCash + netInvestingCash + netFinancingCash).toFixed(2));

  const endingCashBalance = Number(
    accounts
      .filter((a) => cashAccountIds.has(String(a._id)))
      .reduce((s, a) => {
        const sums = cumMap.get(String(a._id)) || { debit: 0, credit: 0 };
        return s + (sums.debit - sums.credit);
      }, 0)
      .toFixed(2)
  );

  return {
    period: { fromDate, toDate, asOfDate },
    trialBalance: {
      rows: trialBalanceRows,
      totalDebit: tbTotalDebit,
      totalCredit: tbTotalCredit,
      isBalanced: Math.abs(tbTotalDebit - tbTotalCredit) < 0.01,
    },
    profitAndLoss: {
      revenueItems,
      expenseItems,
      totalRevenue,
      totalExpense,
      netProfit,
    },
    balanceSheet: {
      assetItems,
      liabilityItems,
      equityItems,
      currentPeriodEarnings,
      totalAssets,
      totalLiabilities,
      totalEquity,
      totalLiabilitiesAndEquity: Number((totalLiabilities + totalEquity).toFixed(2)),
      isBalanced: Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 0.01,
    },
    cashFlow: {
      operating: {
        inflow: Number(operatingInflow.toFixed(2)),
        outflow: Number(operatingOutflow.toFixed(2)),
        net: netOperatingCash,
      },
      investing: {
        inflow: Number(investingInflow.toFixed(2)),
        outflow: Number(investingOutflow.toFixed(2)),
        net: netInvestingCash,
      },
      financing: {
        inflow: Number(financingInflow.toFixed(2)),
        outflow: Number(financingOutflow.toFixed(2)),
        net: netFinancingCash,
      },
      netCashChange,
      endingCashBalance,
    },
  };
}

export async function closeFiscalYear(
  fiscalYear: number,
  actor: { userId?: string | null; userEmail?: string },
  notes?: string
) {
  await ensureDefaultChartOfAccounts();

  const existing = await FiscalYearClose.findOne({ fiscalYear, isClosed: true });
  if (existing) {
    throw new Error(`Fiscal Year ${fiscalYear} is already closed.`);
  }

  const startDate = new Date(fiscalYear, 0, 1, 0, 0, 0, 0);
  const endDate = new Date(fiscalYear, 11, 31, 23, 59, 59, 999);

  const statements = await computeFinancialStatements({
    fromDate: startDate,
    toDate: endDate,
    asOfDate: endDate,
  });

  const { revenueItems, expenseItems, totalRevenue, totalExpense, netProfit } =
    statements.profitAndLoss;

  const closingLines: PostJournalLineInput[] = [];
  for (const r of revenueItems) {
    if (r.amount > 0) {
      closingLines.push({ accountCode: r.code, debit: r.amount, memo: `Close FY ${fiscalYear} revenue` });
    } else if (r.amount < 0) {
      closingLines.push({ accountCode: r.code, credit: Math.abs(r.amount), memo: `Close FY ${fiscalYear} revenue` });
    }
  }
  for (const e of expenseItems) {
    if (e.amount > 0) {
      closingLines.push({ accountCode: e.code, credit: e.amount, memo: `Close FY ${fiscalYear} expense` });
    } else if (e.amount < 0) {
      closingLines.push({ accountCode: e.code, debit: Math.abs(e.amount), memo: `Close FY ${fiscalYear} expense` });
    }
  }

  let closingJournal: any = null;
  if (closingLines.length > 0 && Math.abs(netProfit) > 0.005) {
    if (netProfit > 0) {
      closingLines.push({
        accountCode: '3100',
        credit: netProfit,
        memo: `Net Income transferred to Retained Earnings (FY ${fiscalYear})`,
      });
    } else {
      closingLines.push({
        accountCode: '3100',
        debit: Math.abs(netProfit),
        memo: `Net Loss transferred to Retained Earnings (FY ${fiscalYear})`,
      });
    }

    closingJournal = await postJournalEntry({
      date: endDate,
      entryType: 'year_closing',
      description: `Financial Year ${fiscalYear} Closing Entry`,
      referenceType: 'FiscalYearClose',
      referenceCode: `FY-${fiscalYear}`,
      lines: closingLines,
      createdBy: actor.userId,
      createdByEmail: actor.userEmail,
      bypassYearCloseCheck: true,
    });
  }

  const closedDoc = await FiscalYearClose.create({
    fiscalYear,
    startDate,
    endDate,
    totalRevenue,
    totalExpense,
    netIncome: netProfit,
    closingJournalId: closingJournal?._id || null,
    closingJournalCode: closingJournal?.entryCode || undefined,
    isClosed: true,
    notes: notes?.trim() || undefined,
    closedBy: actor.userId ? new mongoose.Types.ObjectId(actor.userId) : null,
    closedByEmail: actor.userEmail,
    closedAt: new Date(),
  });

  await logActivity({
    userId: actor.userId || undefined,
    userEmail: actor.userEmail,
    action: 'CLOSE_FISCAL_YEAR',
    resource: 'FiscalYearClose',
    resourceId: String(closedDoc._id),
    details: { fiscalYear, totalRevenue, totalExpense, netIncome: netProfit },
  });

  return closedDoc;
}
