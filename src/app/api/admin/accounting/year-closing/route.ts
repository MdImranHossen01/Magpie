import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import FiscalYearClose from '@/models/FiscalYearClose';
import { closeFiscalYear } from '@/lib/doubleEntryAccounting';
import { canApproveFinancials, canViewFinancialReports } from '@/lib/magpiePermissions';

export async function GET() {
  const session = await auth();
  if (!canViewFinancialReports(session)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await dbConnect();
  const closedYears = await FiscalYearClose.find().sort({ fiscalYear: -1 }).lean();
  return NextResponse.json({ success: true, closedYears });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!canApproveFinancials(session)) {
    return NextResponse.json(
      { error: 'Only Super Admin or Admin can close a Financial Year.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const fiscalYear = Number(body?.fiscalYear);
    if (!fiscalYear || fiscalYear < 2000 || fiscalYear > 2100) {
      return NextResponse.json({ error: 'Valid fiscalYear is required' }, { status: 400 });
    }

    await dbConnect();
    const closedDoc = await closeFiscalYear(
      fiscalYear,
      {
        userId: (session?.user as any)?.id || null,
        userEmail: session?.user?.email || undefined,
      },
      body?.notes
    );

    return NextResponse.json({ success: true, closedYear: closedDoc }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to close fiscal year' }, { status: 400 });
  }
}
