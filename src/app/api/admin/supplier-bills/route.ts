import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import SupplierBill from '@/models/SupplierBill';
import Supplier from '@/models/Supplier';
import LedgerAccount from '@/models/LedgerAccount';
import LedgerTransaction from '@/models/LedgerTransaction';
import crypto from 'crypto';

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session || !(['admin', 'super_admin', 'manager', 'moderator'].includes((session?.user as any)?.role))) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const filter = searchParams.get('filter'); // 'all', 'paid', 'due'
    const supplierId = searchParams.get('supplierId');

    await connectToDatabase();

    const query: any = {};
    if (filter === 'paid') {
      query.status = 'Paid';
    } else if (filter === 'due') {
      query.status = 'Due';
    }

    if (supplierId) {
      query.supplier = supplierId;
    }

    const bills = await SupplierBill.find(query)
      .populate('supplier', 'name companyName phone email address')
      .populate('paymentAccountId', 'accountName accountType')
      .sort({ date: -1, createdAt: -1 })
      .lean();

    return NextResponse.json(bills);
  } catch (error: any) {
    console.error('Error fetching supplier bills:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session || !(['admin', 'super_admin', 'manager', 'moderator'].includes((session?.user as any)?.role))) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      supplierId,
      supplier: directSupplier,
      date,
      items,
      discount = 0,
      subtotal,
      total,
      paidAmount = 0,
      paymentMethod = 'Cash',
      expectedPaymentDate,
      paymentAccountId
    } = body;

    const supplier = supplierId || directSupplier;

    if (!supplier || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ message: 'Supplier and bill items are required' }, { status: 400 });
    }

    await connectToDatabase();

    const supplierDoc = await Supplier.findById(supplier);
    if (!supplierDoc) {
      return NextResponse.json({ message: 'Supplier not found' }, { status: 404 });
    }

    // Auto-generate Bill Number
    const datePrefix = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const billNo = `PB-${datePrefix}-${randomSuffix}`;

    const calculatedSubtotal = items.reduce((sum: number, it: any) => sum + (Number(it.quantity) * Number(it.price)), 0);
    const calculatedTotal = Math.max(0, calculatedSubtotal - (Number(discount) || 0));
    const finalPaid = Math.min(calculatedTotal, Number(paidAmount) || 0);
    const dueAmount = Math.max(0, calculatedTotal - finalPaid);
    const status = dueAmount === 0 ? 'Paid' : 'Due';

    let finalBillDate = new Date();
    if (date) {
      const parsed = new Date(date);
      const now = new Date();
      if (parsed.toDateString() === now.toDateString()) {
        finalBillDate = now;
      } else {
        finalBillDate = parsed;
      }
    }

    const newBill = await SupplierBill.create({
      billNo,
      supplier,
      date: finalBillDate,
      items: items.map((it: any) => ({
        name: it.name.trim(),
        quantity: Number(it.quantity) || 1,
        price: Number(it.price) || 0
      })),
      subtotal: calculatedSubtotal,
      discount: Number(discount) || 0,
      total: calculatedTotal,
      paidAmount: finalPaid,
      dueAmount,
      paymentMethod,
      expectedPaymentDate: expectedPaymentDate ? new Date(expectedPaymentDate) : undefined,
      paymentAccountId: paymentAccountId || undefined,
      status
    });

    // Update supplier current balance with due amount
    supplierDoc.currentBalance = (supplierDoc.currentBalance || 0) + dueAmount;
    await supplierDoc.save();

    // If initial paidAmount > 0, log expense/cash-out to ledger
    if (finalPaid > 0) {
      try {
        const account = paymentAccountId 
          ? await LedgerAccount.findById(paymentAccountId)
          : (await LedgerAccount.findOne({ isDefault: true }) || await LedgerAccount.findOne());

        if (account) {
          const balanceAfter = (account.currentBalance || 0) - finalPaid;
          account.currentBalance = balanceAfter;
          await account.save();

          await LedgerTransaction.create({
            account: account._id,
            date: finalBillDate,
            description: `Purchase Bill ${billNo} Payment to ${supplierDoc.name} (${paymentMethod})`,
            type: 'debit',
            amount: finalPaid,
            reference: billNo,
            balanceAfter
          });

          // Log expense into Expense collection for /admin/expenses-incomes and daily/monthly reports
          try {
            const Expense = (await import('@/models/Expense')).default;
            await Expense.create({
              title: `Purchase Bill Payment - ${billNo}`,
              amount: finalPaid,
              category: 'Others Expense',
              type: 'expense',
              paymentAccountId: account._id,
              date: finalBillDate,
              reference: billNo,
              description: `Payment for Purchase Bill ${billNo} to supplier ${supplierDoc.name}`
            });
          } catch (expErr) {
            console.error('Error logging purchase bill payment to Expense collection:', expErr);
          }
        }
      } catch (ledgerErr) {
        console.error('[Ledger SupplierBill Log Error]', ledgerErr);
      }
    }

    const populated = await SupplierBill.findById(newBill._id)
      .populate('supplier', 'name companyName phone email address')
      .populate('paymentAccountId', 'accountName accountType');

    // Sync to Accounts Payable in ledger
    try {
      const { syncPayablesToLedger } = await import('@/lib/ledgerHelper');
      await syncPayablesToLedger();
    } catch (syncErr) {
      console.error('[SupplierBill Sync Error]', syncErr);
    }

    // Sync to Double-Entry Accounting (MAGPIE Business)
    try {
      const { postJournalEntry } = await import('@/lib/doubleEntryAccounting');
      if (calculatedTotal > 0) {
        await postJournalEntry({
          date: finalBillDate,
          entryType: 'order_cost',
          description: `[${billNo}] Supplier Purchase Bill — ${supplierDoc.name}`,
          referenceType: 'SupplierBill',
          referenceId: String(newBill._id),
          referenceCode: billNo,
          lines: [
            { accountCode: '5010', debit: calculatedTotal, credit: 0 },
            { accountCode: '2010', debit: 0, credit: calculatedTotal },
          ],
        });
      }
      if (finalPaid > 0) {
        const payAccCode = paymentMethod === 'Bank' ? '1020' : paymentMethod === 'MFS' ? '1030' : '1010';
        await postJournalEntry({
          date: finalBillDate,
          entryType: 'supplier_payment',
          description: `[${billNo}] Supplier Payment — ${supplierDoc.name}`,
          referenceType: 'SupplierBill',
          referenceId: String(newBill._id),
          referenceCode: billNo,
          lines: [
            { accountCode: '2010', debit: finalPaid, credit: 0 },
            { accountCode: payAccCode, debit: 0, credit: finalPaid },
          ],
        });
      }
    } catch (journalErr) {
      console.error('[SupplierBill Journal Error]', journalErr);
    }

    return NextResponse.json(populated, { status: 201 });
  } catch (error: any) {
    console.error('Error creating supplier bill:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
