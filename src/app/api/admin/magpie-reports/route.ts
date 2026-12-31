import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import dbConnect from '@/lib/db';
import CorporateOrder from '@/models/CorporateOrder';
import Bill from '@/models/Bill';
import SupplierBill from '@/models/SupplierBill';
import Partner from '@/models/Partner';
import PartnerTransaction from '@/models/PartnerTransaction';
import LedgerAccount from '@/models/LedgerAccount';
import Expense from '@/models/Expense';
import BusinessLoan from '@/models/BusinessLoan';
import { canViewFinancialReports, getEffectiveRole } from '@/lib/magpiePermissions';

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!canViewFinancialReports(session)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await dbConnect();
  const { searchParams } = new URL(request.url);
  const year = parseInt(searchParams.get('year') || String(new Date().getFullYear()), 10);
  const monthParam = searchParams.get('month'); // optional 1..12

  const startDate =
    monthParam && monthParam !== 'all'
      ? new Date(year, parseInt(monthParam, 10) - 1, 1)
      : new Date(year, 0, 1);
  const endDate =
    monthParam && monthParam !== 'all'
      ? new Date(year, parseInt(monthParam, 10), 0, 23, 59, 59, 999)
      : new Date(year, 11, 31, 23, 59, 59, 999);

  const [orders, clientBills, supplierBills, expenses, partners, accounts, partnerTxs, loans] = await Promise.all([
    CorporateOrder.find({
      status: { $ne: 'Cancelled' },
      orderDate: { $gte: startDate, $lte: endDate },
    })
      .sort({ orderDate: -1 })
      .lean(),
    Bill.find({
      documentType: 'bill',
      date: { $gte: startDate, $lte: endDate },
    })
      .sort({ date: -1 })
      .lean(),
    SupplierBill.find({
      dueAmount: { $gt: 0 },
    }).lean(),
    Expense.find({
      resellerId: null,
      type: { $ne: 'income' },
      date: { $gte: startDate, $lte: endDate },
    }).lean(),
    Partner.find().sort({ status: 1, joinedDate: 1 }).lean(),
    LedgerAccount.find({ resellerId: null }).sort({ type: 1, name: 1 }).lean(),
    PartnerTransaction.find({
      approvalStatus: 'approved',
      effectiveDate: { $gte: startDate, $lte: endDate },
    }).lean(),
    BusinessLoan.find({ resellerId: null }).lean(),
  ]);

  const orderCodeSet = new Set(orders.map((o: any) => o.orderCode).filter(Boolean));
  const operatingExpenses = (expenses as any[]).filter(
    (e) => !e.reference || !orderCodeSet.has(e.reference)
  );

  const corpSales = orders.reduce((s, o) => s + (o.totalSales || 0), 0);
  const billSales = (clientBills as any[]).reduce((s, b) => s + (Number(b.total) || 0), 0);
  const totalSales = corpSales + billSales;
  const totalPurchase = orders.reduce((s, o) => s + (o.totalPurchaseCost || 0), 0);
  const totalOrderExtraExpense = orders.reduce((s, o) => s + (o.totalExtraExpenses || 0), 0);
  const totalOperatingExpense = operatingExpenses.reduce((s, e: any) => s + (Number(e.amount) || 0), 0);
  const totalExpense = totalOrderExtraExpense + totalOperatingExpense;
  const netProfit = totalSales - totalPurchase - totalExpense;
  const corpReceivable = orders.reduce((s, o) => s + (o.customerDue || 0), 0);
  const billReceivable = (clientBills as any[]).reduce((s, b) => s + Math.max(0, Number(b.currentBillDue) || 0), 0);
  const totalReceivable = corpReceivable + billReceivable;
  const corpPayable = orders.reduce((s, o) => s + (o.supplierPayable || 0), 0);
  const supplierBillPayable = (supplierBills as any[]).reduce((s, sb) => s + Math.max(0, Number(sb.dueAmount) || 0), 0);
  const totalPayable = corpPayable + supplierBillPayable;

  const totalCashAndBank = accounts.reduce((s, a: any) => s + (Number(a.currentBalance) || 0), 0);
  const totalBusinessLoans = loans.reduce(
    (s, l: any) => s + Math.max(0, (Number(l.totalAmount) || 0) - (Number(l.paidAmount) || 0)),
    0
  );

  // Monthly breakdown (Jan..Dec for selected year)
  const monthlyMap = Array.from({ length: 12 }, (_, idx) => ({
    month: idx + 1,
    label: new Date(year, idx, 1).toLocaleString('en-US', { month: 'short' }),
    sales: 0,
    purchase: 0,
    expense: 0,
    netProfit: 0,
    orderCount: 0,
  }));

  for (const o of orders) {
    const m = new Date(o.orderDate).getMonth();
    if (monthlyMap[m]) {
      monthlyMap[m].sales += o.totalSales || 0;
      monthlyMap[m].purchase += o.totalPurchaseCost || 0;
      monthlyMap[m].expense += o.totalExtraExpenses || 0;
      monthlyMap[m].orderCount += 1;
    }
  }
  for (const b of clientBills as any[]) {
    const m = new Date(b.date || b.createdAt).getMonth();
    if (monthlyMap[m]) {
      monthlyMap[m].sales += Number(b.total) || 0;
      monthlyMap[m].orderCount += 1;
    }
  }
  for (const e of operatingExpenses) {
    const m = new Date(e.date).getMonth();
    if (monthlyMap[m]) {
      monthlyMap[m].expense += Number(e.amount) || 0;
    }
  }
  for (const m of monthlyMap) {
    m.netProfit = Number((m.sales - m.purchase - m.expense).toFixed(2));
  }

  const role = getEffectiveRole(session);
  const userEmail = session?.user?.email?.toLowerCase();

  const partnerSummaries = partners
    .filter((p) => (role === 'partner' ? p.email?.toLowerCase() === userEmail : true))
    .map((p) => {
      const dueProfit = Number(
        ((p.totalProfitEarned || 0) - (p.totalLossAllocated || 0) - (p.totalProfitPaid || 0)).toFixed(2)
      );
      return {
        _id: p._id,
        partnerCode: p.partnerCode,
        name: p.name,
        email: p.email,
        status: p.status,
        profitSharePercent: p.profitSharePercent,
        lossSharePercent: p.lossSharePercent,
        capitalBalance: p.capitalBalance || 0,
        totalInvested: p.totalInvested || 0,
        totalCapitalWithdrawn: p.totalCapitalWithdrawn || 0,
        totalProfitEarned: p.totalProfitEarned || 0,
        totalLossAllocated: p.totalLossAllocated || 0,
        totalProfitPaid: p.totalProfitPaid || 0,
        dueProfit,
        loanBalance: p.loanBalance || 0,
      };
    });

  return NextResponse.json({
    success: true,
    filters: { year, month: monthParam || 'all' },
    kpis: {
      totalSales: Number(totalSales.toFixed(2)),
      totalPurchase: Number(totalPurchase.toFixed(2)),
      totalOrderExtraExpense: Number(totalOrderExtraExpense.toFixed(2)),
      totalOperatingExpense: Number(totalOperatingExpense.toFixed(2)),
      totalExpense: Number(totalExpense.toFixed(2)),
      netProfit: Number(netProfit.toFixed(2)),
      totalReceivable: Number(totalReceivable.toFixed(2)),
      totalPayable: Number(totalPayable.toFixed(2)),
      totalCashAndBank: Number(totalCashAndBank.toFixed(2)),
      totalBusinessLoans: Number(totalBusinessLoans.toFixed(2)),
      orderCount: orders.length + clientBills.length,
    },
    accounts: accounts.map((a: any) => ({
      _id: a._id,
      name: a.name,
      type: a.category || a.type,
      balance: a.currentBalance || 0,
    })),
    partnerSummaries,
    orderPnL: [
      ...orders.map((o) => ({
        _id: o._id,
        orderCode: o.orderCode,
        orderDate: o.orderDate,
        customerName: o.customerName,
        companyName: o.companyName,
        status: o.status,
        totalSales: o.totalSales,
        totalPurchaseCost: o.totalPurchaseCost,
        totalExtraExpenses: o.totalExtraExpenses,
        netProfit: o.netProfit,
        customerDue: o.customerDue,
        supplierPayable: o.supplierPayable,
        isProfitDistributed: o.isProfitDistributed,
      })),
      ...(clientBills as any[]).map((b) => ({
        _id: b._id,
        orderCode: b.invoiceNo,
        orderDate: b.date || b.createdAt,
        customerName: b.clientName,
        companyName: 'Personal / Client Bill',
        status: b.status === 'Paid' ? 'Completed' : 'Confirmed',
        totalSales: Number(b.total) || 0,
        totalPurchaseCost: 0,
        totalExtraExpenses: 0,
        netProfit: Number(b.total) || 0,
        customerDue: Math.max(0, Number(b.currentBillDue) || 0),
        supplierPayable: 0,
        isProfitDistributed: Boolean(b.isProfitDistributed),
      })),
    ].sort((a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime()),
    monthlyBreakdown: monthlyMap,
    partnerPeriodTxCount: partnerTxs.length,
  });
}
