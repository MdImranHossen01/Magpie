import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import CorporateOrder from '@/models/CorporateOrder';
import Expense from '@/models/Expense';
import LedgerAccount from '@/models/LedgerAccount';
import LedgerTransaction from '@/models/LedgerTransaction';
import { logLedgerTransaction, seedLedgerAccounts } from '@/lib/ledgerHelper';
import { postJournalEntry } from '@/lib/doubleEntryAccounting';
import { logActivity } from '@/lib/activityLogger';
import {
  canApproveFinancials,
  canManageCorporateOrders,
  generateCode,
  getEffectiveRole,
} from '@/lib/magpiePermissions';

function recalculateCorporateOrder(order: any) {
  const approvedEntries = (order.costEntries || []).filter(
    (c: any) => c.firstApprovalStatus === 'approved' && c.secondApprovalStatus === 'approved'
  );
  const approvedEntriesTotal = approvedEntries.reduce(
    (s: number, c: any) => s + (Number(c.actualAmount) || 0),
    0
  );
  const estimatedEntriesTotal = (order.costEntries || []).reduce(
    (s: number, c: any) => s + (Number(c.estimatedAmount) || 0),
    0
  );

  const flatExtra =
    (order.designCost || 0) +
    (order.printingCost || 0) +
    (order.packagingCost || 0) +
    (order.transportCost || 0) +
    (order.otherCost || 0);

  order.totalExtraExpenses = Number((flatExtra + approvedEntriesTotal).toFixed(2));
  order.totalCost = Number(((order.totalPurchaseCost || 0) + order.totalExtraExpenses).toFixed(2));
  order.estimatedTotalCost = Number(
    ((order.totalPurchaseCost || 0) + flatExtra + estimatedEntriesTotal).toFixed(2)
  );
  order.costVariance = Number((order.totalCost - order.estimatedTotalCost).toFixed(2));
  order.netProfit = Number(((order.totalSales || 0) - order.totalCost).toFixed(2));
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!canManageCorporateOrders(session)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const { action } = body;
    const actorEmail = session?.user?.email || 'system';
    const actorId = (session?.user as any)?.id || null;

    await dbConnect();
    const order = await CorporateOrder.findById(id);
    if (!order) {
      return NextResponse.json({ error: 'Corporate order not found' }, { status: 404 });
    }
    if (order.isLocked && action !== 'add_attachment') {
      return NextResponse.json({ error: 'This order is locked after profit distribution.' }, { status: 409 });
    }

    // 1. ADD INDIVIDUAL COST ENTRY (Pending 1st & 2nd Approval)
    if (action === 'add_cost_entry') {
      const { category, description, estimatedAmount, actualAmount, date, receiptUrl } = body;
      if (!category || !description?.trim() || Number(actualAmount) <= 0) {
        return NextResponse.json(
          { error: 'category, description, and positive actualAmount are required' },
          { status: 400 }
        );
      }

      order.costEntries.push({
        category,
        description: description.trim(),
        estimatedAmount: Math.max(0, Number(estimatedAmount) || 0),
        actualAmount: Number(actualAmount),
        date: date ? new Date(date) : new Date(),
        receiptUrl: receiptUrl?.trim() || undefined,
        firstApprovalStatus: 'pending',
        secondApprovalStatus: 'pending',
        createdByEmail: actorEmail,
        createdAt: new Date(),
      });

      order.history.push({
        action: 'ADD_COST_ENTRY',
        summary: `Added ${category} cost entry: ৳${Number(actualAmount).toLocaleString()} (Est: ৳${Number(estimatedAmount || 0).toLocaleString()}) — Pending 2-level approval`,
        actorEmail,
        timestamp: new Date(),
      });

      recalculateCorporateOrder(order);
      await order.save();
    }

    // 2. APPROVE / REJECT COST ENTRY (1st Approval & 2nd Approval)
    else if (action === 'approve_cost_entry') {
      const { entryId, level, decision } = body; // level: 1 | 2, decision: 'approved' | 'rejected'
      if (!entryId || ![1, 2].includes(level) || !['approved', 'rejected'].includes(decision)) {
        return NextResponse.json({ error: 'Invalid approval parameters' }, { status: 400 });
      }
      if (level === 2 && !canApproveFinancials(session)) {
        return NextResponse.json(
          { error: 'Only Super Admin or Admin can grant 2nd Level Approval.' },
          { status: 403 }
        );
      }

      const entry = order.costEntries.find((c: any) => String(c._id) === String(entryId));
      if (!entry) {
        return NextResponse.json({ error: 'Cost entry not found' }, { status: 404 });
      }

      if (level === 1) {
        entry.firstApprovalStatus = decision;
        entry.firstApprovedByEmail = actorEmail;
        entry.firstApprovedAt = new Date();
      } else {
        if (entry.firstApprovalStatus !== 'approved') {
          return NextResponse.json(
            { error: '1st Level Approval is required before 2nd Level Approval.' },
            { status: 400 }
          );
        }
        entry.secondApprovalStatus = decision;
        entry.secondApprovedByEmail = actorEmail;
        entry.secondApprovedAt = new Date();

        if (decision === 'approved') {
          // Post Double-Entry Journal for approved order expense
          try {
            await postJournalEntry({
              date: entry.date || new Date(),
              entryType: 'order_cost',
              description: `[${order.orderCode}] ${entry.category} Cost: ${entry.description}`,
              referenceType: 'CorporateOrder',
              referenceId: String(order._id),
              referenceCode: order.orderCode,
              lines: [
                { accountCode: '5020', debit: entry.actualAmount, orderId: String(order._id) },
                { accountCode: '1010', credit: entry.actualAmount, orderId: String(order._id) },
              ],
              createdBy: actorId,
              createdByEmail: actorEmail,
            });
          } catch (err) {
            console.error('[CorporateOrder Cost Approval] Journal sync warning:', err);
          }
        }
      }

      order.history.push({
        action: `COST_LEVEL_${level}_${decision.toUpperCase()}`,
        summary: `Level ${level} ${decision} for ${entry.category} cost (৳${entry.actualAmount.toLocaleString()})`,
        actorEmail,
        timestamp: new Date(),
      });

      recalculateCorporateOrder(order);
      await order.save();
    }

    // 3. RECORD PARTIAL / MULTIPLE CUSTOMER PAYMENT (Generates Money Receipt Code)
    else if (action === 'add_payment') {
      const { amount, method, accountCode, type, reference, note, date } = body;
      const amt = Number(amount);
      if (!amt || amt <= 0) {
        return NextResponse.json({ error: 'Positive payment amount is required' }, { status: 400 });
      }

      const receiptCode = generateCode('RCP');
      const paymentType = type || 'partial';
      const cashCode = accountCode || (method === 'Cash' ? '1010' : method === 'MFS' ? '1030' : '1020');

      order.payments.push({
        receiptCode,
        date: date ? new Date(date) : new Date(),
        amount: amt,
        method: method || 'Bank',
        accountCode: cashCode,
        type: paymentType,
        reference: reference?.trim() || '',
        note: note?.trim() || '',
        createdByEmail: actorEmail,
      });

      if (paymentType === 'advance') {
        order.customerAdvance = Number(((order.customerAdvance || 0) + amt).toFixed(2));
      }
      order.customerPaid = Number(((order.customerPaid || 0) + amt).toFixed(2));
      order.customerDue = Math.max(0, Number(((order.totalSales || 0) - order.customerPaid).toFixed(2)));

      // Auto-post Double-Entry Journal + Main Ledger (AR/CASH) + Income Record
      try {
        const payDate = date ? new Date(date) : new Date();
        const creditAccountCode = paymentType === 'advance' ? '2050' : '1100';
        await postJournalEntry({
          date: payDate,
          entryType: paymentType === 'advance' ? 'customer_advance' : 'customer_payment',
          description: `[${order.orderCode}] Customer ${paymentType} payment (${receiptCode})`,
          referenceType: 'CorporateOrder',
          referenceId: String(order._id),
          referenceCode: receiptCode,
          lines: [
            { accountCode: cashCode, debit: amt, orderId: String(order._id) },
            { accountCode: creditAccountCode, credit: amt, orderId: String(order._id) },
          ],
          createdBy: actorId,
          createdByEmail: actorEmail,
        });

        await seedLedgerAccounts();
        const targetCode: 'CASH' | 'BANK' = method === 'Cash' ? 'CASH' : 'BANK';
        await logLedgerTransaction(
          'AR',
          'credit',
          amt,
          `Corporate Order Payment (${receiptCode}) — ${order.orderCode}`,
          receiptCode,
          payDate
        );
        const ledgerAcc = await LedgerAccount.findOne({
          code: targetCode,
          $or: [{ resellerId: null }, { resellerId: { $exists: false } }],
        });
        if (ledgerAcc) {
          const updatedAcc = await LedgerAccount.findByIdAndUpdate(
            ledgerAcc._id,
            { $inc: { currentBalance: amt } },
            { new: true }
          );
          await LedgerTransaction.create({
            account: ledgerAcc._id,
            date: payDate,
            description: `Corporate Order Payment (${receiptCode}) — ${order.orderCode}`,
            type: 'debit',
            amount: amt,
            reference: receiptCode,
            balanceAfter: updatedAcc ? updatedAcc.currentBalance : (ledgerAcc.currentBalance || 0) + amt,
            resellerId: null,
          });
        }
        await Expense.create({
          title: `Corporate Order Payment — ${order.customerName} (${receiptCode})`,
          amount: amt,
          category: 'Sales Revenue',
          type: 'income',
          paymentAccountId: ledgerAcc?._id,
          resellerId: null,
          date: payDate,
          description: `Order ${order.orderCode} (${paymentType})`,
          reference: receiptCode,
        });
      } catch (err) {
        console.error('[CorporateOrder Payment] Journal/Ledger sync warning:', err);
      }

      order.history.push({
        action: 'ADD_PAYMENT',
        summary: `Received ${paymentType} payment ৳${amt.toLocaleString()} via ${method || 'Bank'} (${receiptCode})`,
        actorEmail,
        timestamp: new Date(),
      });

      await order.save();
    }

    // 4. RECORD PARTIAL / FINAL DELIVERY (Generates Delivery Challan Code)
    else if (action === 'add_delivery') {
      const { items, courierOrVehicle, receiverName, notes, date } = body;
      if (!Array.isArray(items) || items.length === 0) {
        return NextResponse.json({ error: 'Delivered items are required' }, { status: 400 });
      }

      const challanCode = generateCode('CHL');
      for (const delItem of items) {
        const match = order.items.find((i) => i.productName === delItem.productName);
        if (match) {
          match.deliveredQuantity = Math.min(
            match.quantity,
            (match.deliveredQuantity || 0) + Number(delItem.quantityDelivered || 0)
          );
        }
      }

      const allDelivered = order.items.every((i) => (i.deliveredQuantity || 0) >= i.quantity);
      const deliveryStatus: 'Partial' | 'Final' = allDelivered ? 'Final' : 'Partial';

      order.deliveries.push({
        challanCode,
        date: date ? new Date(date) : new Date(),
        items: items.map((i: any) => ({
          productName: i.productName,
          quantityDelivered: Number(i.quantityDelivered),
        })),
        courierOrVehicle: courierOrVehicle?.trim() || '',
        receiverName: receiverName?.trim() || '',
        status: deliveryStatus,
        notes: notes?.trim() || '',
        createdByEmail: actorEmail,
      });

      order.status = allDelivered ? 'Delivered' : 'Partially Delivered';
      if (allDelivered) order.deliveryDate = new Date();

      order.history.push({
        action: 'ADD_DELIVERY',
        summary: `${deliveryStatus} Delivery recorded (${challanCode})`,
        actorEmail,
        timestamp: new Date(),
      });

      await order.save();
    }

    // 5. ATTACH DESIGN / IMAGE / DOCUMENT
    else if (action === 'add_attachment') {
      const { name, url, type } = body;
      if (!name?.trim() || !url?.trim()) {
        return NextResponse.json({ error: 'Attachment name and URL are required' }, { status: 400 });
      }
      order.attachments.push({
        name: name.trim(),
        url: url.trim(),
        type: type || 'other',
        uploadedByEmail: actorEmail,
        uploadedAt: new Date(),
      });
      order.history.push({
        action: 'ADD_ATTACHMENT',
        summary: `Attached ${type || 'document'}: ${name.trim()}`,
        actorEmail,
        timestamp: new Date(),
      });
      await order.save();
    }

    // 6. CANCEL ORDER & PROCESS REFUND
    else if (action === 'cancel_and_refund') {
      const { reason, refundAmount, accountCode, method } = body;
      if (!reason?.trim()) {
        return NextResponse.json({ error: 'Mandatory cancellation reason is required' }, { status: 400 });
      }

      const refundAmt = Math.max(0, Number(refundAmount) || 0);
      order.status = 'Cancelled';
      order.cancellationReason = reason.trim();
      order.refundAmount = refundAmt;
      order.refundDate = refundAmt > 0 ? new Date() : null;

      if (refundAmt > 0) {
        const receiptCode = generateCode('RFD');
        const cashCode = accountCode || (method === 'Cash' ? '1010' : '1020');
        order.payments.push({
          receiptCode,
          date: new Date(),
          amount: refundAmt,
          method: method || 'Bank',
          accountCode: cashCode,
          type: 'refund',
          note: `Refund for cancelled order: ${reason.trim()}`,
          createdByEmail: actorEmail,
        });

        try {
          await postJournalEntry({
            date: new Date(),
            entryType: 'refund',
            description: `[${order.orderCode}] Customer Cancellation Refund (${receiptCode}): ${reason.trim()}`,
            referenceType: 'CorporateOrder',
            referenceId: String(order._id),
            referenceCode: receiptCode,
            lines: [
              { accountCode: '2050', debit: refundAmt, orderId: String(order._id) },
              { accountCode: cashCode, credit: refundAmt, orderId: String(order._id) },
            ],
            createdBy: actorId,
            createdByEmail: actorEmail,
          });
        } catch (err) {
          console.error('[CorporateOrder Refund] Journal sync warning:', err);
        }
      }

      order.history.push({
        action: 'CANCEL_AND_REFUND',
        summary: `Order cancelled. Reason: ${reason.trim()}${refundAmt > 0 ? ` | Refund: ৳${refundAmt.toLocaleString()}` : ''}`,
        actorEmail,
        timestamp: new Date(),
      });

      await order.save();
    } else {
      return NextResponse.json({ error: `Unsupported action: ${action}` }, { status: 400 });
    }

    await logActivity({
      userId: actorId || undefined,
      userEmail: actorEmail,
      role: getEffectiveRole(session),
      action: `CORPORATE_ORDER_${String(action).toUpperCase()}`,
      resource: 'CorporateOrder',
      resourceId: String(order._id),
      details: { orderCode: order.orderCode, action },
    });

    return NextResponse.json({ success: true, order });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Action failed' }, { status: 400 });
  }
}
