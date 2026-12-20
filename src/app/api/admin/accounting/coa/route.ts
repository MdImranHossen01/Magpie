import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import ChartOfAccount from '@/models/ChartOfAccount';
import { ensureDefaultChartOfAccounts, getNormalBalance } from '@/lib/doubleEntryAccounting';
import { canManageAccounting, canViewFinancialReports } from '@/lib/magpiePermissions';
import { logActivity } from '@/lib/activityLogger';

export async function GET() {
  const session = await auth();
  if (!canViewFinancialReports(session)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await dbConnect();
  await ensureDefaultChartOfAccounts();

  const accounts = await ChartOfAccount.find().sort({ code: 1 }).lean();
  return NextResponse.json({ success: true, accounts });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!canManageAccounting(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { code, name, type, subType, description } = body;

    if (!code?.trim() || !name?.trim() || !type) {
      return NextResponse.json({ error: 'Account code, name, and type are required' }, { status: 400 });
    }

    await dbConnect();
    await ensureDefaultChartOfAccounts();

    const exists = await ChartOfAccount.findOne({ code: code.trim() });
    if (exists) {
      return NextResponse.json({ error: `Account code ${code.trim()} already exists` }, { status: 409 });
    }

    const account = await ChartOfAccount.create({
      code: code.trim(),
      name: name.trim(),
      type,
      subType: subType || 'other',
      normalBalance: getNormalBalance(type),
      openingBalance: 0,
      currentBalance: 0,
      isSystem: false,
      isActive: true,
      description: description?.trim() || '',
    });

    await logActivity({
      userId: (session?.user as any)?.id,
      userEmail: session?.user?.email || undefined,
      action: 'CREATE_COA_ACCOUNT',
      resource: 'ChartOfAccount',
      resourceId: String(account._id),
      details: { code: account.code, name: account.name, type: account.type },
    });

    return NextResponse.json({ success: true, account }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to create account' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const session = await auth();
  if (!canManageAccounting(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { id, name, description, isActive } = body;
    if (!id) {
      return NextResponse.json({ error: 'Account id is required' }, { status: 400 });
    }

    await dbConnect();
    const acc = await ChartOfAccount.findById(id);
    if (!acc) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    }

    if (name?.trim()) acc.name = name.trim();
    if (description !== undefined) acc.description = String(description).trim();
    if (typeof isActive === 'boolean' && !acc.isSystem) acc.isActive = isActive;

    await acc.save();

    await logActivity({
      userId: (session?.user as any)?.id,
      userEmail: session?.user?.email || undefined,
      action: 'UPDATE_COA_ACCOUNT',
      resource: 'ChartOfAccount',
      resourceId: String(acc._id),
      details: { code: acc.code, name: acc.name, isActive: acc.isActive },
    });

    return NextResponse.json({ success: true, account: acc });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update account' }, { status: 500 });
  }
}
