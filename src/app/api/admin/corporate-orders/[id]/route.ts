import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import CorporateOrder from '@/models/CorporateOrder';
import { canManageCorporateOrders, canViewFinancialReports } from '@/lib/magpiePermissions';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!canManageCorporateOrders(session) && !canViewFinancialReports(session)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await dbConnect();
  const { id } = await context.params;
  const order = await CorporateOrder.findById(id).lean();
  if (!order) {
    return NextResponse.json({ error: 'Corporate order not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, order });
}
