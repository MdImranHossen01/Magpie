/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import Bill from '@/models/Bill';
import User from '@/models/User';
import Order from '@/models/Order';
import CorporateOrder from '@/models/CorporateOrder';

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session || !(['admin', 'super_admin', 'manager', 'moderator', 'accountant', 'staff'].includes((session?.user as any)?.role))) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    await connectToDatabase();

    // 1. Get unique clients from Bill collection (sorted by newest, includes bills, offers, chalans)
    const billClients = await Bill.aggregate([
      {
        $sort: { createdAt: -1 }
      },
      {
        $group: {
          _id: {
            $cond: [
              { $and: [{ $ne: ["$clientPhone", null] }, { $ne: ["$clientPhone", ""] }] },
              "$clientPhone",
              { $toLower: "$clientName" }
            ]
          },
          name: { $first: "$clientName" },
          phone: { $first: "$clientPhone" },
          email: { $first: "$clientEmail" },
          address: { $first: "$clientAddress" }
        }
      }
    ]);

    // 2. Get registered users (role: 'user')
    const users = await User.find({ role: 'user' }).lean();

    // 3. Get recent orders with shipping addresses
    const recentOrders = await Order.find(
      { 'shippingAddress.fullName': { $exists: true, $ne: '' } },
      { shippingAddress: 1, createdAt: 1 }
    )
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    // 4. Get corporate order clients + aggregate outstanding due per customer
    const corpClients = await CorporateOrder.find(
      {},
      { customerName: 1, companyName: 1, customerPhone: 1, customerEmail: 1, customerAddress: 1, customerDue: 1, status: 1, createdAt: 1 }
    )
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();

    const registryMap = new Map<string, {
      name: string;
      companyName?: string;
      phone: string;
      email: string;
      address: string;
      previousDue: number;
    }>();

    // Add corporate clients first (includes companyName & sums active customerDue)
    corpClients.forEach((cc: any) => {
      const key = (cc.customerPhone || cc.customerEmail || cc.customerName || '').trim().toLowerCase();
      if (!key) return;
      const due = cc.status !== 'Cancelled' ? Math.max(0, Number(cc.customerDue) || 0) : 0;
      const existing = registryMap.get(key);
      if (!existing) {
        registryMap.set(key, {
          name: cc.customerName || '',
          companyName: cc.companyName || '',
          phone: cc.customerPhone || '',
          email: cc.customerEmail || '',
          address: cc.customerAddress || '',
          previousDue: due,
        });
      } else {
        existing.previousDue = Number((existing.previousDue + due).toFixed(2));
      }
    });

    // Add bill clients to registry
    billClients.forEach((bc: any) => {
      const key = (bc.phone || bc.email || bc.name || '').trim().toLowerCase();
      if (!key) return;

      const existing = registryMap.get(key);
      if (existing) {
        if (!existing.name && bc.name) existing.name = bc.name;
        if (!existing.phone && bc.phone) existing.phone = bc.phone;
        if (!existing.email && bc.email) existing.email = bc.email;
        if (!existing.address && bc.address) existing.address = bc.address;
      } else {
        registryMap.set(key, {
          name: bc.name || '',
          companyName: '',
          phone: bc.phone || '',
          email: bc.email || '',
          address: bc.address || '',
          previousDue: 0,
        });
      }
    });

    // Merge recent order clients
    recentOrders.forEach((ord: any) => {
      const sa = ord.shippingAddress;
      if (!sa) return;
      const key = (sa.phone || sa.fullName || '').trim().toLowerCase();
      if (!key) return;

      const fullAddr = [sa.street, sa.city, sa.state, sa.division].filter(Boolean).join(', ');
      const existing = registryMap.get(key);
      if (existing) {
        if (!existing.address && fullAddr) existing.address = fullAddr;
      } else {
        registryMap.set(key, {
          name: sa.fullName || '',
          phone: sa.phone || '',
          email: '',
          address: fullAddr || '',
          previousDue: 0,
        });
      }
    });

    // Merge registered users
    users.forEach((u: any) => {
      const key = (u.phone || u.email || u.name || '').trim().toLowerCase();
      if (!key) return;

      const existing = registryMap.get(key);
      const defaultAddr = u.addresses?.find((a: any) => a.isDefault) || u.addresses?.[0];
      const addressString = defaultAddr
        ? [defaultAddr.street, defaultAddr.city, defaultAddr.state, defaultAddr.division].filter(Boolean).join(', ')
        : '';

      if (existing) {
        if (!existing.email && u.email) existing.email = u.email;
        if (!existing.phone && u.phone) existing.phone = u.phone;
        if (!existing.address && addressString) existing.address = addressString;
      } else {
        registryMap.set(key, {
          name: u.name || '',
          phone: u.phone || '',
          email: u.email || '',
          address: addressString || '',
          previousDue: 0,
        });
      }
    });

    const suggestions = Array.from(registryMap.values()).filter(
      item => item.name || item.phone || item.email
    );

    return NextResponse.json({ success: true, data: suggestions });
  } catch (error: any) {
    console.error('Error fetching client suggestions:', error);
    return NextResponse.json({ success: false, message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
