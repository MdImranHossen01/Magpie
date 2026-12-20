import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import JournalEntry from '@/models/JournalEntry';
import ChartOfAccount from '@/models/ChartOfAccount';
import {
  computeBalanceDelta,
  ensureDefaultChartOfAccounts,
  postJournalEntry,
} from '@/lib/doubleEntryAccounting';
import { canManageAccounting, canViewFinancialReports } from '@/lib/magpiePermissions';

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!canViewFinancialReports(session)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await dbConnect();
  await ensureDefaultChartOfAccounts();

  const { searchParams } = new URL(request.url);
  const accountId = searchParams.get('accountId');
  const entryType = searchParams.get('entryType');
  const fromDate = searchParams.get('fromDate');
  const toDate = searchParams.get('toDate');
  const limit = Math.min(Number(searchParams.get('limit')) || 100, 500);

  const query: Record<string, any> = {};
  if (entryType && entryType !== 'all') query.entryType = entryType;
  if (fromDate || toDate) {
    query.date = {};
    if (fromDate) query.date.$gte = new Date(fromDate);
    if (toDate) {
      const end = new Date(toDate);
      end.setHours(23, 59, 59, 999);
      query.date.$lte = end;
    }
  }
  if (accountId && accountId !== 'all') {
    query['lines.accountId'] = accountId;
  }

  const entries = await JournalEntry.find(query)
    .sort({ date: -1, createdAt: -1 })
    .limit(limit)
    .lean();

  // If accountId is specified, compute chronological General Ledger running balance
  let generalLedger: any[] | null = null;
  let ledgerAccount: any = null;
  if (accountId && accountId !== 'all') {
    ledgerAccount = await ChartOfAccount.findById(accountId).lean();
    if (ledgerAccount) {
      const chronological = [...entries].reverse();
      let runningBalance = 0;
      generalLedger = [];
      for (const entry of chronological) {
        for (const line of entry.lines) {
          if (String(line.accountId) !== String(accountId)) continue;
          const delta = computeBalanceDelta(
            ledgerAccount.normalBalance,
            line.debit || 0,
            line.credit || 0
          );
          runningBalance = Number((runningBalance + delta).toFixed(2));
          generalLedger.push({
            entryId: String(entry._id),
            entryCode: entry.entryCode,
            date: entry.date,
            entryType: entry.entryType,
            status: entry.status,
            description: line.memo || entry.description,
            referenceCode: entry.referenceCode,
            debit: line.debit || 0,
            credit: line.credit || 0,
            runningBalance,
          });
        }
      }
    }
  }

  return NextResponse.json({
    success: true,
    entries,
    generalLedger,
    ledgerAccount,
  });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!canManageAccounting(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { date, entryType, description, referenceType, referenceId, referenceCode, lines } = body;

    if (!description?.trim()) {
      return NextResponse.json({ error: 'Description is required' }, { status: 400 });
    }

    await dbConnect();
    const entry = await postJournalEntry({
      date,
      entryType: entryType || 'manual',
      description,
      referenceType,
      referenceId,
      referenceCode,
      lines,
      createdBy: (session?.user as any)?.id || null,
      createdByEmail: session?.user?.email || undefined,
    });

    return NextResponse.json({ success: true, entry }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to post journal entry' }, { status: 400 });
  }
}

export async function DELETE() {
  return NextResponse.json(
    {
      error:
        'Posted financial journal entries cannot be deleted. Use the Reversal/Adjustment endpoint instead.',
    },
    { status: 405 }
  );
}
