/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import Order from '@/models/Order';

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as any)?.role;
    if (!session?.user || !['admin', 'super_admin', 'manager', 'moderator'].includes(role)) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const rawPhone = req.nextUrl.searchParams.get('phone')?.trim() || '';
    const digits = rawPhone.replace(/\D/g, '');
    if (digits.length < 7) {
      return NextResponse.json({ orders: [], totalOrders: 0, totalSpent: 0 });
    }

    const last10 = digits.slice(-10);
    const regex = new RegExp(last10 + '$');

    await connectToDatabase();
    const orders = await Order.find({
      $or: [
        { 'shippingAddress.phone': regex },
        { customerPhone: regex },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('_id orderNumber status paymentStatus totalAmount createdAt items')
      .lean();

    const totalOrders = await Order.countDocuments({
      $or: [
        { 'shippingAddress.phone': regex },
        { customerPhone: regex },
      ],
    });

    const totalSpent = orders.reduce(
      (sum: number, o: any) => sum + (o.status !== 'cancelled' ? Number(o.totalAmount || 0) : 0),
      0
    );

    return NextResponse.json({ orders, totalOrders, totalSpent });
  } catch (error: any) {
    return NextResponse.json({ message: error?.message || 'Failed to load orders' }, { status: 500 });
  }
}
