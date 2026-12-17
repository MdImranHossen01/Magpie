import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/db';
import Order from '@/models/Order';
import Product from '@/models/Product';
import User from '@/models/User';
import GlobalSettings from '@/models/GlobalSettings';
import { auth } from '@/auth';
import crypto from 'crypto';

const ALLOWED_ORDER_STATUSES = [
  'Order Placed',
  'Confirmed',
  'Paid',
  'Ready for Delivery',
  'Released for Delivery',
  'Delivered',
  'Cancelled',
] as const;

function buildCorsHeaders(req: NextRequest): HeadersInit {
  const origin = req.headers.get('origin') || '';
  const allowOrigin =
    origin === 'https://web.whatsapp.com' ||
    origin.startsWith('chrome-extension://') ||
    origin.startsWith('http://localhost:')
      ? origin
      : 'https://web.whatsapp.com';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-sync-secret',
    'Access-Control-Allow-Credentials': 'true',
  };
}

function normalizePhoneTail(rawPhone: string): string {
  const digits = String(rawPhone || '').replace(/[^0-9]/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function buildPhoneRegex(tail10: string): RegExp {
  const pattern = tail10.split('').join('[\\s\\-]*');
  return new RegExp(pattern);
}

async function isAuthorized(req: NextRequest): Promise<boolean> {
  const configuredSecret = process.env.WHATSAPP_SYNC_SECRET?.trim();
  const headerSecret = req.headers.get('x-sync-secret')?.trim();
  const querySecret = req.nextUrl.searchParams.get('secret')?.trim();

  if (configuredSecret && (headerSecret === configuredSecret || querySecret === configuredSecret)) {
    return true;
  }

  try {
    const session = await auth();
    const role = (session?.user as any)?.role;
    const email = session?.user?.email?.toLowerCase();
    if (
      role === 'admin' ||
      role === 'super_admin' ||
      role === 'manager' ||
      role === 'moderator' ||
      email === 'imranshuvo101@gmail.com'
    ) {
      return true;
    }
  } catch {
    // ignore
  }

  return false;
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: buildCorsHeaders(req) });
}

/**
 * GET /api/admin/whatsapp-sync
 * - ?ping=1              -> Test connection & return store name
 * - ?phone=+88017...     -> Fetch customer's recent orders + risk stats (total, delivered, cancelled)
 */
export async function GET(req: NextRequest) {
  const corsHeaders = buildCorsHeaders(req);

  if (!(await isAuthorized(req))) {
    return NextResponse.json(
      { ok: false, message: 'Unauthorized. Log in as Admin on your store or set Sync Secret.' },
      { status: 401, headers: corsHeaders }
    );
  }

  try {
    await connectToDatabase();
    const settingsDoc = await GlobalSettings.findOne().sort({ updatedAt: -1 }).select('brandName').lean();
    const storeName = (settingsDoc as any)?.brandName || process.env.NEXT_PUBLIC_STORE_NAME || 'Janopriyo';

    if (req.nextUrl.searchParams.get('ping') === '1') {
      return NextResponse.json(
        { ok: true, storeName, allowedStatuses: ALLOWED_ORDER_STATUSES },
        { headers: corsHeaders }
      );
    }

    const searchProducts = req.nextUrl.searchParams.get('searchProducts');
    if (searchProducts !== null) {
      const q = searchProducts.trim();
      const filter: any = { deletedAt: null };
      if (q) {
        const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        filter.$or = [{ name: rx }, { sku: rx }];
      }
      const docs = await Product.find(filter)
        .sort({ updatedAt: -1 })
        .limit(15)
        .select('_id name sku price salePrice stock images variants')
        .lean();

      const products = docs.map((p: any) => ({
        _id: String(p._id),
        name: p.name || 'Product',
        sku: p.sku || '',
        price: Number(p.salePrice || p.price || 0),
        stock: Number(p.stock || 0),
        image: Array.isArray(p.images) ? p.images[0] || '' : '',
        variants: Array.isArray(p.variants)
          ? p.variants.map((v: any) => ({
              color: v.color || '',
              size: v.size || '',
              stock: Number(v.stock || 0),
              price: Number(v.price || p.salePrice || p.price || 0),
            }))
          : [],
      }));

      return NextResponse.json({ ok: true, products }, { headers: corsHeaders });
    }

    const phone = req.nextUrl.searchParams.get('phone')?.trim() || '';
    const isHandle = phone.startsWith('@');
    const tail = isHandle ? phone.toLowerCase().replace(/\s+/g, '') : normalizePhoneTail(phone);
    if (!isHandle && tail.length < 8) {
      return NextResponse.json(
        { ok: false, matched: false, message: 'Invalid phone number' },
        { status: 400, headers: corsHeaders }
      );
    }

    const phoneFilter = isHandle
      ? { $regex: new RegExp(tail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }
      : { $regex: buildPhoneRegex(tail) };

    const rawOrders = await Order.find({
      'shippingAddress.phone': phoneFilter,
      deletedAt: null,
    })
      .sort({ createdAt: -1 })
      .limit(15)
      .select(
        '_id shortId status paymentStatus paymentMethod totalAmount deliveryCharge couponCode couponDiscountAmount walletAmountUsed paidAmount internalNote items shippingAddress shippingDetails createdAt updatedAt'
      )
      .lean();

    if (!rawOrders || rawOrders.length === 0) {
      return NextResponse.json(
        { ok: true, matched: false, storeName, latestOrder: null, orders: [], stats: null },
        { headers: corsHeaders }
      );
    }

    const storeOrigin = req.nextUrl.origin;
    const formattedOrders = rawOrders.map((o: any) => {
      const items = (o.items || []).map((it: any) => {
        const qty = Number(it.quantity || 1);
        const price = Number(it.price || 0);
        return {
          product: it.product ? String(it.product) : '',
          name: it.name || 'Item',
          quantity: qty,
          price,
          color: it.color || '',
          size: it.size || '',
          image: it.image || '',
          lineTotal: qty * price,
        };
      });
      const deliveryCharge = Number(o.deliveryCharge || 0);
      const couponDiscountAmount = Number(o.couponDiscountAmount || 0);
      const walletAmountUsed = Number(o.walletAmountUsed || 0);
      const discount = couponDiscountAmount + walletAmountUsed;
      const totalAmount = Number(o.totalAmount || 0);
      const itemsSubtotal = items.reduce((s: number, it: any) => s + it.lineTotal, 0);
      const subtotal = itemsSubtotal > 0 ? itemsSubtotal : Math.max(0, totalAmount - deliveryCharge + discount);
      const paidAmount =
        o.paymentStatus === 'Paid'
          ? totalAmount
          : Math.min(totalAmount, Math.max(0, Number(o.paidAmount || 0)));
      const dueAmount = o.status === 'Cancelled' ? 0 : Math.max(0, totalAmount - paidAmount);

      return {
        _id: o._id,
        shortId: o.shortId,
        status: o.status,
        paymentStatus: o.paymentStatus || 'Pending',
        paymentMethod: o.paymentMethod || '',
        subtotal,
        deliveryCharge,
        couponCode: o.couponCode || null,
        couponDiscountAmount,
        walletAmountUsed,
        discount,
        totalAmount,
        paidAmount,
        dueAmount,
        shareUrl: `${storeOrigin}/orders/${o._id}`,
        items,
        internalNote: o.internalNote || '',
        shippingAddress: o.shippingAddress,
        shippingDetails: o.shippingDetails,
        createdAt: o.createdAt,
        updatedAt: o.updatedAt,
      };
    });

    const deliveredCount = formattedOrders.filter((o: any) => o.status === 'Delivered').length;
    const cancelledCount = formattedOrders.filter((o: any) => o.status === 'Cancelled').length;
    const activeOrders = formattedOrders.filter((o: any) => o.status !== 'Cancelled');
    const totalSpent = activeOrders.reduce((sum: number, o: any) => sum + o.totalAmount, 0);
    const totalPaid = activeOrders.reduce((sum: number, o: any) => sum + o.paidAmount, 0);
    const totalDue = activeOrders.reduce((sum: number, o: any) => sum + o.dueAmount, 0);
    const totalDiscount = activeOrders.reduce((sum: number, o: any) => sum + o.discount, 0);

    return NextResponse.json(
      {
        ok: true,
        matched: true,
        storeName,
        latestOrder: formattedOrders[0],
        orders: formattedOrders,
        stats: {
          totalOrders: formattedOrders.length,
          deliveredCount,
          cancelledCount,
          totalSpent,
          totalPaid,
          totalDue,
          totalDiscount,
        },
      },
      { headers: corsHeaders }
    );
  } catch (error: any) {
    console.error('[Janopriyo WhatsApp Sync GET Error]:', error);
    return NextResponse.json(
      { ok: false, message: error?.message || 'Internal Server Error' },
      { status: 500, headers: corsHeaders }
    );
  }
}

/**
 * POST /api/admin/whatsapp-sync
 * Updates an order's status directly from WhatsApp Web Chrome Extension.
 */
export async function POST(req: NextRequest) {
  const corsHeaders = buildCorsHeaders(req);

  if (!(await isAuthorized(req))) {
    return NextResponse.json(
      { ok: false, message: 'Unauthorized' },
      { status: 401, headers: corsHeaders }
    );
  }

  try {
    await connectToDatabase();
    const body = await req.json();

    // ── Action: Create Manual Order directly from WhatsApp Extension ──
    if (body?.action === 'create_order') {
      const shipping = body?.shippingAddress || {};
      const fullName = String(shipping.fullName || '').trim();
      const phone = String(shipping.phone || '').trim();
      const street = String(shipping.street || '').trim();
      const rawItems = Array.isArray(body?.items) ? body.items : [];

      if (!fullName || !phone || !street || rawItems.length === 0) {
        return NextResponse.json(
          { ok: false, message: 'Full Name, Phone, Street Address, and at least one product are required.' },
          { status: 400, headers: corsHeaders }
        );
      }

      const phoneTokens = phone.split(',').map((s) => s.trim()).filter(Boolean);
      const primaryPhoneToken = phoneTokens.find((s) => !s.startsWith('@')) || phoneTokens[0] || phone;
      const digitsPhone = primaryPhoneToken.replace(/[^0-9]/g, '');
      const handleSlug = primaryPhoneToken.replace(/[^a-zA-Z0-9._-]/g, '').toLowerCase() || 'guest';
      const rawEmail = String(shipping.email || '').trim();
      const primaryEmail = (rawEmail.split(',')[0]?.trim() || `${digitsPhone || handleSlug}@manual.order`).toLowerCase();

      let user = await User.findOne({
        $or: [{ email: primaryEmail }, { phone: primaryPhoneToken }],
      });
      if (!user) {
        user = await User.create({
          name: fullName,
          email: primaryEmail,
          phone: primaryPhoneToken,
          role: 'user',
        });
      }

      let subtotal = 0;
      const validatedItems: any[] = [];
      for (const it of rawItems) {
        const qty = Math.max(1, Number(it.quantity || 1));
        const prod: any = it.product ? await Product.findById(it.product) : null;
        if (!prod) {
          return NextResponse.json(
            { ok: false, message: `Product not found: ${it.name || it.product}` },
            { status: 400, headers: corsHeaders }
          );
        }

        const hasVariant = !!(it.color || it.size);
        if (hasVariant) {
          const updated = await Product.findOneAndUpdate(
            {
              _id: prod._id,
              variants: {
                $elemMatch: {
                  ...(it.color ? { color: it.color } : {}),
                  ...(it.size ? { size: it.size } : {}),
                  stock: { $gte: qty },
                },
              },
            },
            { $inc: { 'variants.$.stock': -qty } },
            { new: true }
          );
          if (!updated) {
            return NextResponse.json(
              { ok: false, message: `Insufficient stock for ${prod.name}` },
              { status: 400, headers: corsHeaders }
            );
          }
        } else {
          const updated = await Product.findOneAndUpdate(
            { _id: prod._id, stock: { $gte: qty } },
            { $inc: { stock: -qty } },
            { new: true }
          );
          if (!updated) {
            return NextResponse.json(
              { ok: false, message: `Insufficient stock for ${prod.name} (Available: ${prod.stock || 0})` },
              { status: 400, headers: corsHeaders }
            );
          }
        }

        const unitPrice = it.price !== undefined && Number(it.price) >= 0 ? Number(it.price) : Number(prod.salePrice || prod.price || 0);
        subtotal += unitPrice * qty;
        validatedItems.push({
          product: prod._id,
          name: prod.name,
          quantity: qty,
          price: unitPrice,
          purchasePrice: Number(prod.purchasePrice || 0),
          image: it.image || prod.images?.[0] || '',
          color: it.color || undefined,
          size: it.size || undefined,
        });
      }

      const deliveryCharge = Math.max(0, Number(body?.deliveryCharge ?? 120));
      const discount = Math.max(0, Number(body?.couponDiscountAmount ?? 0));
      const totalAmount = Math.max(0, subtotal + deliveryCharge - discount);
      const orderStatus = ALLOWED_ORDER_STATUSES.includes(body?.status) ? body.status : 'Order Placed';
      const paymentStatus =
        orderStatus === 'Paid' || orderStatus === 'Delivered'
          ? 'Paid'
          : ['Pending', 'Paid', 'Failed'].includes(body?.paymentStatus)
          ? body.paymentStatus
          : 'Pending';
      const paidAmount = paymentStatus === 'Paid' ? totalAmount : 0;
      const dueAmount = orderStatus === 'Cancelled' ? 0 : Math.max(0, totalAmount - paidAmount);

      const newOrder: any = await Order.create({
        user: user._id,
        items: validatedItems,
        totalAmount,
        deliveryCharge,
        couponDiscountAmount: discount,
        shippingAddress: {
          fullName,
          phone,
          email: rawEmail || undefined,
          street,
          city: String(shipping.city || 'Bangladesh').trim(),
          state: String(shipping.state || 'Bangladesh').trim(),
          division: String(shipping.division || 'Bangladesh').trim(),
          zipCode: String(shipping.zipCode || '0000').trim(),
          country: 'Bangladesh',
        },
        paymentMethod: String(body?.paymentMethod || 'COD').trim(),
        paymentStatus,
        status: orderStatus,
        shortId: crypto.randomBytes(4).toString('hex').toUpperCase(),
        internalNote: String(body?.internalNote || '').trim() || undefined,
        lastContactedAt: new Date(),
        contactedToday: true,
      } as any);

      const storeOrigin = req.nextUrl.origin;
      return NextResponse.json(
        {
          ok: true,
          order: {
            _id: newOrder._id,
            shortId: newOrder.shortId,
            status: newOrder.status,
            paymentStatus: newOrder.paymentStatus,
            subtotal,
            deliveryCharge,
            discount,
            totalAmount,
            paidAmount,
            dueAmount,
            shareUrl: `${storeOrigin}/orders/${newOrder._id}`,
            items: validatedItems.map((it) => ({ ...it, lineTotal: it.price * it.quantity })),
            shippingAddress: newOrder.shippingAddress,
            createdAt: newOrder.createdAt,
          },
        },
        { status: 201, headers: corsHeaders }
      );
    }

    // ── Action: Update an Existing Order directly from WhatsApp Extension ──
    if (body?.action === 'update_order') {
      const targetOrderId = String(body?.orderId || '').trim();
      if (!targetOrderId) {
        return NextResponse.json(
          { ok: false, message: 'orderId is required' },
          { status: 400, headers: corsHeaders }
        );
      }

      const order: any = await Order.findById(targetOrderId);
      if (!order) {
        return NextResponse.json(
          { ok: false, message: 'Order not found' },
          { status: 404, headers: corsHeaders }
        );
      }

      const shipping = body?.shippingAddress || {};
      const fullName = String(shipping.fullName || order.shippingAddress?.fullName || '').trim();
      const phone = String(shipping.phone || order.shippingAddress?.phone || '').trim();
      const street = String(shipping.street || order.shippingAddress?.street || '').trim();
      const email = String(shipping.email ?? order.shippingAddress?.email ?? '').trim();
      const rawItems = Array.isArray(body?.items) && body.items.length > 0 ? body.items : order.items || [];

      if (!fullName || !phone || !street || rawItems.length === 0) {
        return NextResponse.json(
          { ok: false, message: 'Full Name, Phone, Street Address, and at least one product are required.' },
          { status: 400, headers: corsHeaders }
        );
      }

      let subtotal = 0;
      const updatedItems = rawItems.map((it: any) => {
        const qty = Math.max(1, Number(it.quantity || 1));
        const price = Math.max(0, Number(it.price || 0));
        subtotal += qty * price;
        return {
          ...(it.product ? { product: it.product } : {}),
          name: String(it.name || 'Item').trim(),
          quantity: qty,
          price,
          purchasePrice: Number(it.purchasePrice || 0),
          image: it.image || '',
          color: it.color || undefined,
          size: it.size || undefined,
        };
      });

      const deliveryCharge = Math.max(0, Number(body?.deliveryCharge ?? order.deliveryCharge ?? 0));
      const discount = Math.max(0, Number(body?.couponDiscountAmount ?? order.couponDiscountAmount ?? 0));
      const totalAmount = Math.max(0, subtotal + deliveryCharge - discount);
      const orderStatus = ALLOWED_ORDER_STATUSES.includes(body?.status) ? body.status : order.status;
      const paymentStatus =
        orderStatus === 'Paid' || orderStatus === 'Delivered'
          ? 'Paid'
          : ['Pending', 'Paid', 'Failed'].includes(body?.paymentStatus)
          ? body.paymentStatus
          : order.paymentStatus || 'Pending';
      const paidAmount = paymentStatus === 'Paid' ? totalAmount : Number(order.paidAmount || 0);
      const dueAmount = orderStatus === 'Cancelled' ? 0 : Math.max(0, totalAmount - paidAmount);

      order.items = updatedItems;
      order.totalAmount = totalAmount;
      order.deliveryCharge = deliveryCharge;
      order.couponDiscountAmount = discount;
      order.paymentMethod = String(body?.paymentMethod || order.paymentMethod || 'COD').trim();
      order.paymentStatus = paymentStatus;
      order.status = orderStatus;
      order.shippingAddress = {
        ...order.shippingAddress,
        fullName,
        phone,
        email: email || undefined,
        street,
      };
      order.internalNote = String(body?.internalNote ?? order.internalNote ?? '').trim() || undefined;
      order.lastContactedAt = new Date();
      order.contactedToday = true;

      await order.save();

      const storeOrigin = req.nextUrl.origin;
      return NextResponse.json(
        {
          ok: true,
          order: {
            _id: order._id,
            shortId: order.shortId,
            status: order.status,
            paymentStatus: order.paymentStatus,
            subtotal,
            deliveryCharge,
            discount,
            totalAmount,
            paidAmount,
            dueAmount,
            shareUrl: `${storeOrigin}/orders/${order._id}`,
            items: updatedItems.map((it: any) => ({ ...it, lineTotal: it.price * it.quantity })),
            shippingAddress: order.shippingAddress,
            internalNote: order.internalNote || '',
            createdAt: order.createdAt,
          },
        },
        { headers: corsHeaders }
      );
    }

    const orderId = String(body?.orderId || '').trim();
    const status = typeof body?.status === 'string' ? body.status.trim() : '';
    const markContacted = body?.markContacted === true;

    if (!orderId || (!status && !markContacted)) {
      return NextResponse.json(
        { ok: false, message: 'orderId and status (or markContacted) are required' },
        { status: 400, headers: corsHeaders }
      );
    }

    if (status && !ALLOWED_ORDER_STATUSES.includes(status as any)) {
      return NextResponse.json(
        { ok: false, message: `Invalid order status "${status}"` },
        { status: 400, headers: corsHeaders }
      );
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return NextResponse.json(
        { ok: false, message: 'Order not found' },
        { status: 404, headers: corsHeaders }
      );
    }

    if (status) {
      order.status = status as any;
      if (status === 'Paid' || status === 'Delivered') {
        order.paymentStatus = 'Paid';
      }
    }
    (order as any).lastContactedAt = new Date();
    (order as any).contactedToday = true;
    await order.save();

    return NextResponse.json(
      {
        ok: true,
        order: {
          _id: order._id,
          shortId: order.shortId,
          status: order.status,
          paymentStatus: order.paymentStatus,
          totalAmount: order.totalAmount,
          shippingDetails: order.shippingDetails,
        },
      },
      { headers: corsHeaders }
    );
  } catch (error: any) {
    console.error('[Janopriyo WhatsApp Sync POST Error]:', error);
    return NextResponse.json(
      { ok: false, message: error?.message || 'Internal Server Error' },
      { status: 500, headers: corsHeaders }
    );
  }
}
