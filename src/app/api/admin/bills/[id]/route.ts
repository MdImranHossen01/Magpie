import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import connectToDatabase from '@/lib/db';
import Bill from '@/models/Bill';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth();
    if (!session || !(['admin', 'super_admin', 'manager', 'moderator'].includes((session?.user as any)?.role))) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    await connectToDatabase();

    const bill = await Bill.findById(id);
    if (!bill) {
      return NextResponse.json({ message: 'Bill not found' }, { status: 404 });
    }

    return NextResponse.json(bill);
  } catch (error: any) {
    console.error('Error fetching bill:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth();
    if (!session || !(['admin', 'super_admin'].includes((session?.user as any)?.role))) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await req.json();

    await connectToDatabase();

    const bill = await Bill.findById(id);
    if (!bill) {
      return NextResponse.json({ message: 'Bill not found' }, { status: 404 });
    }

    const prevCashInValue = bill.cashIn || 0;

    // Update fields
    const {
      clientName,
      clientPhone,
      clientEmail,
      clientAddress,
      items,
      subtotal,
      deliveryCharge,
      serviceFee,
      discountType,
      discountValue,
      discount,
      total,
      prevDue,
      gTotal,
      cashIn,
      currentBillDue,
      status,
      expectedReceivableDate,
      expectedDeliveryDate,
      termsAndConditions,
      vatTaxIncluded,
      documentType,
      convertedFrom,
    } = body;

    if (clientName !== undefined) bill.clientName = clientName;
    if (clientPhone !== undefined) bill.clientPhone = clientPhone;
    if (clientEmail !== undefined) bill.clientEmail = clientEmail;
    if (clientAddress !== undefined) bill.clientAddress = clientAddress;
    if (items !== undefined) bill.items = items;
    if (subtotal !== undefined) bill.subtotal = subtotal;
    if (deliveryCharge !== undefined) bill.deliveryCharge = deliveryCharge;
    if (serviceFee !== undefined) bill.serviceFee = serviceFee;
    if (discountType !== undefined) bill.discountType = discountType;
    if (discountValue !== undefined) bill.discountValue = discountValue;
    if (discount !== undefined) bill.discount = discount;
    if (total !== undefined) bill.total = total;
    if (prevDue !== undefined) bill.prevDue = prevDue;
    if (gTotal !== undefined) bill.gTotal = gTotal;
    if (cashIn !== undefined) bill.cashIn = cashIn;
    if (currentBillDue !== undefined) bill.currentBillDue = currentBillDue;
    if (status !== undefined) bill.status = status;
    if (documentType !== undefined) bill.documentType = documentType;
    if (convertedFrom !== undefined) bill.convertedFrom = convertedFrom;
    if (vatTaxIncluded !== undefined) bill.vatTaxIncluded = Boolean(vatTaxIncluded);
    if (termsAndConditions !== undefined) bill.termsAndConditions = termsAndConditions;
    if (expectedDeliveryDate !== undefined) {
      bill.expectedDeliveryDate = expectedDeliveryDate ? new Date(expectedDeliveryDate) : undefined;
    }
    
    if (status === 'Paid') {
      bill.currentBillDue = 0;
      bill.cashIn = bill.gTotal;
      bill.expectedReceivableDate = undefined;
    } else if (expectedReceivableDate !== undefined) {
      bill.expectedReceivableDate = expectedReceivableDate ? new Date(expectedReceivableDate) : undefined;
    }

    await bill.save();

    // Log payment updates to ledger
    const paymentReceived = (bill.cashIn || 0) - prevCashInValue;
    if (paymentReceived > 0 && bill.documentType === 'bill') {
      try {
        const { logLedgerTransaction } = await import('@/lib/ledgerHelper');
        const targetAccountCode = (body.accountCode as any) || (body.paymentMethod === 'bank' ? 'BANK' : 'CASH');
        // Debit payment account (Cash or Bank) by the payment amount
        await logLedgerTransaction(
          targetAccountCode,
          'debit',
          paymentReceived,
          `Payment Received for Bill ${bill.invoiceNo}`,
          bill.invoiceNo
        );
        // Credit Accounts Receivable by the payment amount
        await logLedgerTransaction(
          'AR',
          'credit',
          paymentReceived,
          `Payment credit for Bill ${bill.invoiceNo}`,
          bill.invoiceNo
        );

        // Log income into Expense collection for /admin/expenses-incomes and financial reports
        try {
          const Expense = (await import('@/models/Expense')).default;
          await Expense.create({
            title: `Bill Payment Received #${bill.invoiceNo}`,
            amount: paymentReceived,
            category: 'Sales Revenue',
            type: 'income',
            date: new Date(),
            reference: bill.invoiceNo,
            description: `Payment received for Bill ${bill.invoiceNo} from ${bill.clientName}`
          });
        } catch (expErr) {
          console.error('Error logging bill payment to Expense collection:', expErr);
        }

        // Sync subsequent payment with Double-Entry Accounting
        try {
          const { postJournalEntry } = await import('@/lib/doubleEntryAccounting');
          const journalAccCode = targetAccountCode === 'BANK' ? '1020' : '1010';
          await postJournalEntry({
            date: new Date(),
            entryType: 'customer_payment',
            description: `[${bill.invoiceNo}] Client Bill Payment — ${bill.clientName}`,
            referenceType: 'Bill',
            referenceId: String(bill._id),
            referenceCode: bill.invoiceNo,
            lines: [
              { accountCode: journalAccCode, debit: paymentReceived, credit: 0 },
              { accountCode: '1100', debit: 0, credit: paymentReceived },
            ],
          });
        } catch (journalErr) {
          console.error('Error posting client bill payment journal entry:', journalErr);
        }
      } catch (err) {
        console.error('Error logging to ledger:', err);
      }
    }

    return NextResponse.json(bill);
  } catch (error: any) {
    console.error('Error updating bill:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth();
    if (!session || !(['admin', 'super_admin'].includes((session?.user as any)?.role))) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    await connectToDatabase();

    const bill = await Bill.findById(id);
    if (!bill) {
      return NextResponse.json({ message: 'Bill not found' }, { status: 404 });
    }

    // Delete associated ledger transactions for this bill
    try {
      const LedgerTransaction = (await import('@/models/LedgerTransaction')).default;
      const { recalculateLedgerBalance } = await import('@/lib/ledgerHelper');

      if (bill.invoiceNo) {
        await LedgerTransaction.deleteMany({
          $or: [
            { reference: bill.invoiceNo },
            { description: { $regex: bill.invoiceNo, $options: 'i' } }
          ]
        });
        await recalculateLedgerBalance('AR');
        await recalculateLedgerBalance('CASH');
        await recalculateLedgerBalance('BANK');
      }
    } catch (err) {
      console.error('Error removing ledger transactions for bill:', err);
    }

    // Delete associated Expense/Income entries for this bill
    try {
      const Expense = (await import('@/models/Expense')).default;
      await Expense.deleteMany({
        $or: [
          { bill: bill._id },
          { invoiceNo: bill.invoiceNo },
          { reference: bill.invoiceNo },
          { title: { $regex: bill.invoiceNo, $options: 'i' } },
          { description: { $regex: bill.invoiceNo, $options: 'i' } }
        ]
      });
    } catch (err) {
      console.error('Error removing expense entries for bill:', err);
    }

    await Bill.findByIdAndDelete(id);

    return NextResponse.json({ message: 'Bill deleted successfully' });
  } catch (error: any) {
    console.error('Error deleting bill:', error);
    return NextResponse.json({ message: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
