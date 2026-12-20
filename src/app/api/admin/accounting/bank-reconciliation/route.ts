import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import BankReconciliation from '@/models/BankReconciliation';
import ChartOfAccount from '@/models/ChartOfAccount';
import JournalEntry from '@/models/JournalEntry';
import { ensureDefaultChartOfAccounts } from '@/lib/doubleEntryAccounting';
import { canManageAccounting, canViewFinancialReports, generateCode } from '@/lib/magpiePermissions';
import { logActivity } from '@/lib/activityLogger';

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!canViewFinancialReports(session)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await dbConnect();
  await ensureDefaultChartOfAccounts();

  const { searchParams } = new URL(request.url);
  const accountId = searchParams.get('accountId');

  const [reconciliations, bankAccounts] = await Promise.all([
    BankReconciliation.find(accountId ? { accountId } : {})
      .sort({ statementDate: -1, createdAt: -1 })
      .limit(50)
      .lean(),
    ChartOfAccount.find({ subType: { $in: ['bank', 'cash', 'mfs'] }, isActive: true })
      .sort({ code: 1 })
      .lean(),
  ]);

  let recentJournals: any[] = [];
  if (accountId) {
    recentJournals = await JournalEntry.find({ 'lines.accountId': accountId })
      .sort({ date: -1 })
      .limit(100)
      .lean();
  }

  return NextResponse.json({
    success: true,
    reconciliations,
    bankAccounts,
    recentJournals,
  });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!canManageAccounting(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const {
      accountId,
      statementDate,
      statementClosingBalance,
      matchedJournalIds,
      unmatchedBankItems,
      notes,
      finalize,
    } = body;

    if (!accountId || !statementDate || statementClosingBalance === undefined) {
      return NextResponse.json(
        { error: 'accountId, statementDate, and statementClosingBalance are required' },
        { status: 400 }
      );
    }

    await dbConnect();
    const account = await ChartOfAccount.findById(accountId).lean();
    if (!account) {
      return NextResponse.json({ error: 'Bank/Cash account not found' }, { status: 404 });
    }

    const stmtDate = new Date(statementDate);
    stmtDate.setHours(23, 59, 59, 999);

    // Compute exact book balance as of statementDate
    const journals = await JournalEntry.find({
      'lines.accountId': account._id,
      date: { $lte: stmtDate },
    }).lean();

    let bookBalance = 0;
    for (const j of journals) {
      for (const l of j.lines) {
        if (String(l.accountId) === String(account._id)) {
          bookBalance += (l.debit || 0) - (l.credit || 0);
        }
      }
    }
    bookBalance = Number(bookBalance.toFixed(2));

    const items = Array.isArray(unmatchedBankItems) ? unmatchedBankItems : [];
    const depositsInTransit = items
      .filter((i: any) => i.type === 'deposit')
      .reduce((s: number, i: any) => s + (Number(i.amount) || 0), 0);
    const outstandingChecks = items
      .filter((i: any) => i.type === 'withdrawal')
      .reduce((s: number, i: any) => s + (Number(i.amount) || 0), 0);

    const stmtBal = Number(statementClosingBalance);
    const adjustedBankBalance = Number((stmtBal + depositsInTransit - outstandingChecks).toFixed(2));
    const difference = Number((adjustedBankBalance - bookBalance).toFixed(2));

    const status = finalize && Math.abs(difference) < 0.01 ? 'reconciled' : 'draft';

    const doc = await BankReconciliation.create({
      reconciliationCode: generateCode('REC'),
      accountId: account._id,
      accountCode: account.code,
      accountName: account.name,
      statementDate: stmtDate,
      statementClosingBalance: stmtBal,
      bookBalance,
      adjustedBankBalance,
      difference,
      matchedJournalIds: Array.isArray(matchedJournalIds) ? matchedJournalIds : [],
      unmatchedBankItems: items,
      status,
      notes: notes?.trim() || '',
      reconciledBy: (session?.user as any)?.id || null,
      reconciledByEmail: session?.user?.email || undefined,
      reconciledAt: status === 'reconciled' ? new Date() : null,
    });

    await logActivity({
      userId: (session?.user as any)?.id,
      userEmail: session?.user?.email || undefined,
      action: 'CREATE_BANK_RECONCILIATION',
      resource: 'BankReconciliation',
      resourceId: String(doc._id),
      details: {
        reconciliationCode: doc.reconciliationCode,
        accountCode: account.code,
        bookBalance,
        adjustedBankBalance,
        difference,
        status,
      },
    });

    return NextResponse.json({ success: true, reconciliation: doc }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to save reconciliation' }, { status: 400 });
  }
}
