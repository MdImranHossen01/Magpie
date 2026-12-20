import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import { computeFinancialStatements } from '@/lib/doubleEntryAccounting';
import { canViewFinancialReports } from '@/lib/magpiePermissions';

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!canViewFinancialReports(session)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await dbConnect();
  const { searchParams } = new URL(request.url);
  const fromParam = searchParams.get('fromDate');
  const toParam = searchParams.get('toDate');
  const asOfParam = searchParams.get('asOfDate');

  const now = new Date();
  const fromDate = fromParam ? new Date(fromParam) : new Date(now.getFullYear(), 0, 1);
  const toDate = toParam ? new Date(toParam) : new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
  if (toParam) toDate.setHours(23, 59, 59, 999);

  const asOfDate = asOfParam ? new Date(asOfParam) : toDate;
  if (asOfParam) asOfDate.setHours(23, 59, 59, 999);

  const statements = await computeFinancialStatements({ fromDate, toDate, asOfDate });
  return NextResponse.json({ success: true, ...statements });
}
