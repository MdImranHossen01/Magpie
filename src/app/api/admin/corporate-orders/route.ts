import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import CorporateOrder from '@/models/CorporateOrder';
import Quotation from '@/models/Quotation';
import Expense from '@/models/Expense';
import LedgerAccount from '@/models/LedgerAccount';
import LedgerTransaction from '@/models/LedgerTransaction';
import { logLedgerTransaction, seedLedgerAccounts } from '@/lib/ledgerHelper';
import { postJournalEntry } from '@/lib/doubleEntryAccounting';
import { logActivity } from '@/lib/activityLogger';
import {
  canManageCorporateOrders,
  canViewFinancialReports,
  generateCode,
  getEffectiveRole,
} from '@/lib/magpiePermissions';

async function resolveLedgerAccount(accountId?: string | null) {
  await seedLedgerAccounts();
  if (accountId && mongoose.Types.ObjectId.isValid(accountId)) {
    const found = await LedgerAccount.findOne({
      _id: accountId,
      $or: [{ resellerId: null }, { resellerId: { $exists: false } }],
    });
    if (found) return found;
  }
  return LedgerAccount.findOne({
    code: 'CASH',
    $or: [{ resellerId: null }, { resellerId: { $exists: false } }],
  });
}

async function postDirectAccountLedger(
  account: any,
  type: 'debit' | 'credit',
  amount: number,
  description: string,
  reference: string,
  date: Date
) {
  if (!account || amount <= 0) return;
  const change =
    account.type === 'liability'
      ? type === 'credit'
        ? amount
        : -amount
      : type === 'debit'
        ? amount
        : -amount;
  const updated = await LedgerAccount.findByIdAndUpdate(
    account._id,
    { $inc: { currentBalance: change } },
    { new: true }
  );
  await LedgerTransaction.create({
    account: account._id,
    date,
    description,
    type,
    amount,
    reference,
    balanceAfter: updated ? updated.currentBalance : (account.currentBalance || 0) + change,
    resellerId: null,
  });
}

function computeOrderTotals(data: any) {
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items = rawItems.map((it: any) => {
    const quantity = Math.max(1, Number(it.quantity) || 1);
    const purchasePrice = Math.max(0, Number(it.purchasePrice) || 0);
    const sellingPrice = Math.max(0, Number(it.sellingPrice) || 0);
    return {
      productId: it.productId || null,
      productName: String(it.productName || '').trim(),
      sku: it.sku ? String(it.sku).trim() : '',
      quantity,
      purchasePrice,
      sellingPrice,
      linePurchaseTotal: Number((quantity * purchasePrice).toFixed(2)),
      lineSalesTotal: Number((quantity * sellingPrice).toFixed(2)),
    };
  });

  const totalSales = items.reduce((s: number, it: any) => s + it.lineSalesTotal, 0);
  const totalPurchaseCost = items.reduce((s: number, it: any) => s + it.linePurchaseTotal, 0);

  const designCost = Math.max(0, Number(data.designCost) || 0);
  const printingCost = Math.max(0, Number(data.printingCost) || 0);
  const packagingCost = Math.max(0, Number(data.packagingCost) || 0);
  const transportCost = Math.max(0, Number(data.transportCost) || 0);
  const otherCost = Math.max(0, Number(data.otherCost) || 0);

  const totalExtraExpenses = designCost + printingCost + packagingCost + transportCost + otherCost;
  const totalCost = totalPurchaseCost + totalExtraExpenses;
  const netProfit = totalSales - totalCost;

  const previousDue = Math.max(0, Number(data.previousDue) || 0);
  const customerAdvance = Math.max(0, Number(data.customerAdvance) || 0);
  const customerPaid = Math.max(customerAdvance, Number(data.customerPaid) || customerAdvance);
  const customerDue = Math.max(0, totalSales - customerPaid);

  const supplierPaid = Math.max(0, Number(data.supplierPaid) || 0);
  const supplierPayable = Math.max(0, totalPurchaseCost - supplierPaid);

  return {
    items,
    designCost,
    printingCost,
    packagingCost,
    transportCost,
    otherCost,
    totalSales: Number(totalSales.toFixed(2)),
    totalPurchaseCost: Number(totalPurchaseCost.toFixed(2)),
    totalExtraExpenses: Number(totalExtraExpenses.toFixed(2)),
    totalCost: Number(totalCost.toFixed(2)),
    netProfit: Number(netProfit.toFixed(2)),
    previousDue: Number(previousDue.toFixed(2)),
    customerAdvance: Number(customerAdvance.toFixed(2)),
    customerPaid: Number(customerPaid.toFixed(2)),
    customerDue: Number(customerDue.toFixed(2)),
    supplierPaid: Number(supplierPaid.toFixed(2)),
    supplierPayable: Number(supplierPayable.toFixed(2)),
  };
}

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!canManageCorporateOrders(session) && !canViewFinancialReports(session)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await dbConnect();
  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const search = searchParams.get('search')?.trim();

  const query: any = {};
  if (status && status !== 'all') query.status = status;
  if (search) {
    const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [
      { orderCode: rx },
      { customerName: rx },
      { companyName: rx },
      { customerPhone: rx },
    ];
  }

  const orders = await CorporateOrder.find(query).sort({ orderDate: -1, createdAt: -1 }).limit(300).lean();

  const summary = orders.reduce(
    (acc, o) => {
      if (o.status !== 'Cancelled') {
        acc.totalSales += o.totalSales || 0;
        acc.totalCost += o.totalCost || 0;
        acc.netProfit += o.netProfit || 0;
        acc.totalReceivable += o.customerDue || 0;
        acc.totalPayable += o.supplierPayable || 0;
      }
      return acc;
    },
    { totalSales: 0, totalCost: 0, netProfit: 0, totalReceivable: 0, totalPayable: 0 }
  );

  return NextResponse.json({ success: true, orders, summary });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!canManageCorporateOrders(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    if (!body.customerName?.trim() || !body.customerPhone?.trim()) {
      return NextResponse.json({ error: 'Customer name and phone are required' }, { status: 400 });
    }
    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json({ error: 'At least one order item is required' }, { status: 400 });
    }

    await dbConnect();
    const totals = computeOrderTotals(body);
    const txDate = body.orderDate ? new Date(body.orderDate) : new Date();
    const receiveAccount = await resolveLedgerAccount(body.receiveAccountId);
    const payAccount = await resolveLedgerAccount(body.payAccountId);

    const initialPayments =
      totals.customerPaid > 0
        ? [
            {
              receiptCode: generateCode('RCP'),
              date: txDate,
              amount: totals.customerPaid,
              method: receiveAccount?.name || body.paymentMethod || 'Cash',
              accountCode: receiveAccount?.code || 'CASH',
              type: (totals.customerDue <= 0 ? 'final' : 'advance') as 'final' | 'advance',
              reference: body.paymentReference?.trim() || '',
              note: 'Initial payment recorded with order',
              createdByEmail: session?.user?.email || undefined,
            },
          ]
        : [];

    const order = await CorporateOrder.create({
      orderCode: generateCode('MGP'),
      quotationId: body.quotationId || null,
      quotationCode: body.quotationCode || undefined,
      orderDate: txDate,
      deliveryDate: body.deliveryDate ? new Date(body.deliveryDate) : null,
      customerName: body.customerName.trim(),
      companyName: body.companyName?.trim() || '',
      customerPhone: body.customerPhone.trim(),
      customerEmail: body.customerEmail?.trim()?.toLowerCase() || '',
      customerAddress: body.customerAddress?.trim() || '',
      otherCostNote: body.otherCostNote?.trim() || '',
      supplierId: body.supplierId || null,
      supplierName: body.supplierName?.trim() || '',
      status: body.status || 'Confirmed',
      notes: body.notes?.trim() || '',
      payments: initialPayments,
      history: [
        {
          action: 'order_created',
          summary: `Order created (Sales ৳${totals.totalSales.toLocaleString()}, Paid ৳${totals.customerPaid.toLocaleString()})`,
          actorEmail: session?.user?.email || undefined,
          timestamp: new Date(),
        },
      ],
      createdBy: (session?.user as any)?.id || null,
      createdByEmail: session?.user?.email || undefined,
      ...totals,
    });

    if (body.quotationId) {
      await Quotation.updateOne(
        { _id: body.quotationId },
        {
          $set: {
            status: 'Converted',
            convertedOrderId: order._id,
            convertedOrderCode: order.orderCode,
          },
        }
      );
    }

    // Sync to Ledger (AR/AP), Accounts (Cash/Bank/MFS), Income & Expense, and Double-Entry Journal
    if (order.status !== 'Cancelled') {
      try {

        // 1. Accounts Receivable (Debit full sales amount)
        if (order.totalSales > 0) {
          await logLedgerTransaction(
            'AR',
            'debit',
            order.totalSales,
            `Corporate Order ${order.orderCode} — ${order.customerName}`,
            order.orderCode,
            txDate
          );
        }

        // 2. Customer Upfront / Advance Payment -> Credit AR, Debit Selected Cash/Bank/MFS Account, Record Income
        if (order.customerPaid > 0) {
          await logLedgerTransaction(
            'AR',
            'credit',
            order.customerPaid,
            `Customer Payment for ${order.orderCode} (${order.customerName})`,
            order.orderCode,
            txDate
          );
          if (receiveAccount) {
            await postDirectAccountLedger(
              receiveAccount,
              'debit',
              order.customerPaid,
              `Corporate Order Payment: ${order.orderCode} (${order.customerName})`,
              order.orderCode,
              txDate
            );
          }
          await Expense.create({
            title: `Corporate Order Payment — ${order.customerName} (${order.orderCode})`,
            amount: order.customerPaid,
            category: 'Sales Revenue',
            type: 'income',
            paymentAccountId: receiveAccount?._id,
            resellerId: null,
            date: txDate,
            description: order.companyName ? `Company: ${order.companyName}` : undefined,
            reference: order.orderCode,
          });
        }

        // 3. Supplier Purchase Cost -> Credit AP
        if (order.totalPurchaseCost > 0) {
          await logLedgerTransaction(
            'AP',
            'credit',
            order.totalPurchaseCost,
            `Supplier Purchase for ${order.orderCode}${order.supplierName ? ` (${order.supplierName})` : ''}`,
            order.orderCode,
            txDate
          );
        }

        // 4. Supplier Upfront Payment -> Debit AP, Credit Selected Cash/Bank/MFS Account
        if (order.supplierPaid > 0) {
          await logLedgerTransaction(
            'AP',
            'debit',
            order.supplierPaid,
            `Supplier Payment for ${order.orderCode}${order.supplierName ? ` (${order.supplierName})` : ''}`,
            order.orderCode,
            txDate
          );
          if (payAccount) {
            await postDirectAccountLedger(
              payAccount,
              'credit',
              order.supplierPaid,
              `Supplier Payment: ${order.orderCode}${order.supplierName ? ` (${order.supplierName})` : ''}`,
              order.orderCode,
              txDate
            );
          }
        }

        // 5. Extra Order Costs (Design/Printing/Packaging/Transport/Other) -> Expense + Deduct from Pay Account
        if (order.totalExtraExpenses > 0) {
          const breakdown = [
            order.designCost > 0 ? `Design ৳${order.designCost}` : null,
            order.printingCost > 0 ? `Printing ৳${order.printingCost}` : null,
            order.packagingCost > 0 ? `Packaging ৳${order.packagingCost}` : null,
            order.transportCost > 0 ? `Transport ৳${order.transportCost}` : null,
            order.otherCost > 0 ? `Other ৳${order.otherCost}` : null,
          ]
            .filter(Boolean)
            .join(', ');

          if (payAccount) {
            await postDirectAccountLedger(
              payAccount,
              'credit',
              order.totalExtraExpenses,
              `Corporate Order Costs (${order.orderCode}): ${breakdown}`,
              order.orderCode,
              txDate
            );
          }
          await Expense.create({
            title: `Corporate Order Costs — ${order.orderCode}`,
            amount: order.totalExtraExpenses,
            category: 'Packaging & Supplies',
            type: 'expense',
            paymentAccountId: payAccount?._id,
            resellerId: null,
            date: txDate,
            description: breakdown,
            reference: order.orderCode,
          });
        }

        // 6. Double-Entry Accounting Journal (Chart of Accounts sync)
        if (order.totalSales > 0) {
          await postJournalEntry({
            date: txDate,
            entryType: 'order_sale',
            description: `[${order.orderCode}] Corporate Order Sale — ${order.customerName}`,
            referenceType: 'CorporateOrder',
            referenceId: String(order._id),
            referenceCode: order.orderCode,
            lines: [
              { accountCode: '1100', debit: order.totalSales, orderId: String(order._id) },
              { accountCode: '4010', credit: order.totalSales, orderId: String(order._id) },
            ],
            createdBy: (session?.user as any)?.id || null,
            createdByEmail: session?.user?.email || undefined,
          }).catch(() => {});
        }
        if (order.customerPaid > 0) {
          const coaCashCode =
            receiveAccount?.category === 'Bank'
              ? '1020'
              : receiveAccount?.category === 'MFS'
                ? '1030'
                : '1010';
          await postJournalEntry({
            date: txDate,
            entryType: 'customer_payment',
            description: `[${order.orderCode}] Upfront Customer Payment`,
            referenceType: 'CorporateOrder',
            referenceId: String(order._id),
            referenceCode: order.orderCode,
            lines: [
              { accountCode: coaCashCode, debit: order.customerPaid, orderId: String(order._id) },
              { accountCode: '1100', credit: order.customerPaid, orderId: String(order._id) },
            ],
            createdBy: (session?.user as any)?.id || null,
            createdByEmail: session?.user?.email || undefined,
          }).catch(() => {});
        }
      } catch (syncErr) {
        console.error('[CorporateOrders POST] Financial ledger sync warning:', syncErr);
      }
    }

    await logActivity({
      userId: (session?.user as any)?.id,
      userEmail: session?.user?.email || undefined,
      role: getEffectiveRole(session),
      action: 'CREATE_CORPORATE_ORDER',
      resource: 'CorporateOrder',
      resourceId: String(order._id),
      details: {
        orderCode: order.orderCode,
        customerName: order.customerName,
        totalSales: order.totalSales,
        netProfit: order.netProfit,
      },
    });

    return NextResponse.json({ success: true, order }, { status: 201 });
  } catch (err: any) {
    console.error('[CorporateOrders POST] Error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to create corporate order' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const session = await auth();
  if (!canManageCorporateOrders(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { orderId } = body;
    if (!orderId) {
      return NextResponse.json({ error: 'orderId is required' }, { status: 400 });
    }

    await dbConnect();
    const existing = await CorporateOrder.findById(orderId);
    if (!existing) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    if (existing.isLocked || existing.isProfitDistributed) {
      return NextResponse.json(
        { error: 'This order is locked because its profit has already been distributed' },
        { status: 409 }
      );
    }

    const merged = {
      items: body.items ?? existing.items,
      designCost: body.designCost ?? existing.designCost,
      printingCost: body.printingCost ?? existing.printingCost,
      packagingCost: body.packagingCost ?? existing.packagingCost,
      transportCost: body.transportCost ?? existing.transportCost,
      otherCost: body.otherCost ?? existing.otherCost,
      customerAdvance: body.customerAdvance ?? existing.customerAdvance,
      customerPaid: body.customerPaid ?? existing.customerPaid,
      supplierPaid: body.supplierPaid ?? existing.supplierPaid,
    };

    const totals = computeOrderTotals(merged);
    Object.assign(existing, totals);

    if (body.status) existing.status = body.status;
    if (body.deliveryDate !== undefined) {
      existing.deliveryDate = body.deliveryDate ? new Date(body.deliveryDate) : null;
    }
    if (body.supplierName !== undefined) existing.supplierName = String(body.supplierName).trim();
    if (body.otherCostNote !== undefined) existing.otherCostNote = String(body.otherCostNote).trim();
    if (body.notes !== undefined) existing.notes = String(body.notes).trim();

    await existing.save();

    await logActivity({
      userId: (session?.user as any)?.id,
      userEmail: session?.user?.email || undefined,
      role: getEffectiveRole(session),
      action: 'UPDATE_CORPORATE_ORDER',
      resource: 'CorporateOrder',
      resourceId: String(existing._id),
      details: {
        orderCode: existing.orderCode,
        status: existing.status,
        totalSales: existing.totalSales,
        netProfit: existing.netProfit,
        customerDue: existing.customerDue,
        supplierPayable: existing.supplierPayable,
      },
    });

    return NextResponse.json({ success: true, order: existing });
  } catch (err: any) {
    console.error('[CorporateOrders PATCH] Error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to update corporate order' }, { status: 500 });
  }
}
