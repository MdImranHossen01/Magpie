'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { BarChart3, Download, Printer, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

const MONTHS = [
  { value: 'all', label: 'Full Year (All Months)' },
  { value: '1', label: 'January' },
  { value: '2', label: 'February' },
  { value: '3', label: 'March' },
  { value: '4', label: 'April' },
  { value: '5', label: 'May' },
  { value: '6', label: 'June' },
  { value: '7', label: 'July' },
  { value: '8', label: 'August' },
  { value: '9', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

const REPORT_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'partners', label: 'Partner Summary' },
  { id: 'orders', label: 'Order-wise P&L' },
  { id: 'cash-bank', label: 'Cash & Bank' },
  { id: 'receivable-payable', label: 'Receivable & Payable' },
  { id: 'monthly-yearly', label: 'Monthly & Yearly' },
] as const;

type ReportTab = (typeof REPORT_TABS)[number]['id'];

function MagpieReportsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tabParam = (searchParams.get('tab') as ReportTab) || 'overview';
  const activeTab: ReportTab = REPORT_TABS.some((t) => t.id === tabParam) ? tabParam : 'overview';

  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(String(currentYear));
  const [month, setMonth] = useState('all');
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<any>(null);

  const fetchReport = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/magpie-reports?year=${year}&month=${month}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setReport(data);
      } else {
        toast.error(data.error || 'Failed to load financial report');
      }
    } catch {
      toast.error('Network error loading financial report');
    } finally {
      setLoading(false);
    }
  };

  // Single lightweight API call per filter change — switching tabs costs 0 API calls!
  useEffect(() => {
    fetchReport();
  }, [year, month]);

  const setTab = (tab: ReportTab) => {
    router.replace(`/admin/magpie-reports?tab=${tab}`, { scroll: false });
  };

  const exportExcelCsv = () => {
    if (!report) return;
    const lines: string[] = [];
    lines.push(`MAGPIE Financial Report,${year},Month: ${month}`);
    lines.push('');
    lines.push('KPI SUMMARY');
    lines.push('Metric,Amount (BDT)');
    lines.push(`Total Sales,${report.kpis.totalSales}`);
    lines.push(`Total Purchase,${report.kpis.totalPurchase}`);
    lines.push(`Total Order Extra Expense,${report.kpis.totalOrderExtraExpense}`);
    lines.push(`Total Operating Expense,${report.kpis.totalOperatingExpense}`);
    lines.push(`Total Expense,${report.kpis.totalExpense}`);
    lines.push(`Net Profit,${report.kpis.netProfit}`);
    lines.push(`Cash & Bank Balance,${report.kpis.totalCashAndBank}`);
    lines.push(`Customer Receivable,${report.kpis.totalReceivable}`);
    lines.push(`Supplier Payable,${report.kpis.totalPayable}`);
    lines.push(`Outstanding Business Loans,${report.kpis.totalBusinessLoans}`);
    lines.push('');
    lines.push('CASH & BANK ACCOUNTS');
    lines.push('Account Name,Type,Balance (BDT)');
    for (const a of report.accounts || []) {
      lines.push(`"${a.name}","${a.type}",${a.balance}`);
    }
    lines.push('');
    lines.push('PARTNER SUMMARY');
    lines.push('Code,Name,Profit %,Loss %,Capital Balance,Total Invested,Capital Withdrawn,Profit Earned,Profit Paid,Due Profit,Loan Balance');
    for (const p of report.partnerSummaries || []) {
      lines.push(
        `"${p.partnerCode}","${p.name}",${p.profitSharePercent},${p.lossSharePercent},${p.capitalBalance},${p.totalInvested},${p.totalCapitalWithdrawn},${p.totalProfitEarned},${p.totalProfitPaid},${p.dueProfit},${p.loanBalance}`
      );
    }
    lines.push('');
    lines.push('MONTHLY FINANCIAL SUMMARY');
    lines.push('Month,Orders,Sales,Purchase,Expense,Net Profit');
    for (const m of report.monthlyBreakdown || []) {
      lines.push(`"${m.label}",${m.orderCount},${m.sales},${m.purchase},${m.expense},${m.netProfit}`);
    }
    lines.push('');
    lines.push('ORDER-WISE PROFIT & LOSS');
    lines.push('Order Code,Date,Customer,Company,Sales,Purchase,Extra Expense,Net Profit,Customer Due,Supplier Payable,Status');
    for (const o of report.orderPnL || []) {
      lines.push(
        `"${o.orderCode}","${new Date(o.orderDate).toLocaleDateString()}","${o.customerName}","${o.companyName || ''}",${o.totalSales},${o.totalPurchaseCost},${o.totalExtraExpenses},${o.netProfit},${o.customerDue},${o.supplierPayable},"${o.status}"`
      );
    }

    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `magpie-financial-report-${year}-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Excel-compatible CSV report exported!');
  };

  const receivableOrders = (report?.orderPnL || []).filter((o: any) => (o.customerDue || 0) > 0);
  const payableOrders = (report?.orderPnL || []).filter((o: any) => (o.supplierPayable || 0) > 0);

  return (
    <div className="flex-1 space-y-5 w-full min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-primary" />
            MAGPIE Financial Reports
          </h2>
          <p className="text-xs md:text-sm text-muted-foreground">
            Sales, Purchase, Expense, Net Profit, Partner Accounts, Cash/Bank, Receivables, Payables & Monthly/Yearly Export
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-xs"
            value={year}
            onChange={(e) => setYear(e.target.value)}
          >
            {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>
          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-xs"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          >
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          <Button size="sm" variant="outline" onClick={fetchReport}>
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="secondary" onClick={exportExcelCsv} disabled={!report}>
            <Download className="h-4 w-4 mr-1" />
            Excel
          </Button>
          <Button size="sm" onClick={() => window.print()} disabled={!report}>
            <Printer className="h-4 w-4 mr-1" />
            PDF
          </Button>
        </div>
      </div>

      {/* Zero-API-call Report Section Tabs */}
      <div className="flex flex-wrap gap-1.5 print:hidden">
        {REPORT_TABS.map((t) => (
          <Button
            key={t.id}
            size="sm"
            variant={activeTab === t.id ? 'default' : 'outline'}
            onClick={() => setTab(t.id)}
            className="text-xs"
          >
            {t.label}
          </Button>
        ))}
      </div>

      {loading || !report ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : (
        <>
          {/* KPIs always visible on Overview & Print */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Sales ({report.kpis.orderCount} Orders)</CardDescription>
                <CardTitle className="text-2xl">৳{report.kpis.totalSales.toLocaleString()}</CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Purchase + Expenses</CardDescription>
                <CardTitle className="text-2xl">
                  ৳{(report.kpis.totalPurchase + report.kpis.totalExpense).toLocaleString()}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Net Profit / Loss</CardDescription>
                <CardTitle
                  className={`text-2xl ${report.kpis.netProfit >= 0 ? 'text-primary' : 'text-destructive'}`}
                >
                  ৳{report.kpis.netProfit.toLocaleString()}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Cash & Bank Balance</CardDescription>
                <CardTitle className="text-2xl">৳{report.kpis.totalCashAndBank.toLocaleString()}</CardTitle>
              </CardHeader>
            </Card>
          </div>

          {(activeTab === 'overview' || activeTab === 'receivable-payable') && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Customer Receivable (Due)</CardDescription>
                  <CardTitle className="text-xl">৳{report.kpis.totalReceivable.toLocaleString()}</CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Supplier Payable</CardDescription>
                  <CardTitle className="text-xl">৳{report.kpis.totalPayable.toLocaleString()}</CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Outstanding Business Loans</CardDescription>
                  <CardTitle className="text-xl">৳{report.kpis.totalBusinessLoans.toLocaleString()}</CardTitle>
                </CardHeader>
              </Card>
            </div>
          )}

          {/* Partner-wise Summary */}
          {(activeTab === 'overview' || activeTab === 'partners') && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Partner-wise Investment, Profit & Withdrawal</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {/* Mobile Card View */}
                <div className="md:hidden print:hidden p-3 space-y-3">
                  {(report.partnerSummaries || []).length === 0 ? (
                    <div className="text-center py-8 text-xs text-muted-foreground">
                      No partners registered yet.
                    </div>
                  ) : (
                    (report.partnerSummaries || []).map((p: any) => (
                      <div key={p._id} className="rounded-xl border border-border bg-card p-3.5 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-sm text-foreground">{p.name}</div>
                            <div className="text-xs text-muted-foreground font-mono">{p.partnerCode}</div>
                          </div>
                          <Badge variant="outline" className="font-mono text-xs shrink-0">
                            {p.profitSharePercent}% / {p.lossSharePercent}%
                          </Badge>
                        </div>

                        <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/40 p-2.5 text-xs">
                          <div>
                            <div className="text-muted-foreground">Capital Balance</div>
                            <div className="font-semibold text-foreground mt-0.5">৳{p.capitalBalance.toLocaleString()}</div>
                          </div>
                          <div>
                            <div className="text-muted-foreground">Due Profit</div>
                            <div className="font-bold text-primary mt-0.5">৳{p.dueProfit.toLocaleString()}</div>
                          </div>
                          <div>
                            <div className="text-muted-foreground">Profit Earned</div>
                            <div className="text-foreground mt-0.5">৳{p.totalProfitEarned.toLocaleString()}</div>
                          </div>
                          <div>
                            <div className="text-muted-foreground">Profit Paid</div>
                            <div className="text-foreground mt-0.5">৳{p.totalProfitPaid.toLocaleString()}</div>
                          </div>
                          <div className="col-span-2 pt-1 border-t border-border/60 flex items-center justify-between">
                            <span className="text-muted-foreground">Loan Balance</span>
                            <span className="font-medium text-foreground">৳{p.loanBalance.toLocaleString()}</span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block print:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Partner</TableHead>
                        <TableHead className="text-right">Profit / Loss %</TableHead>
                        <TableHead className="text-right">Capital Balance</TableHead>
                        <TableHead className="text-right">Profit Earned</TableHead>
                        <TableHead className="text-right">Profit Paid</TableHead>
                        <TableHead className="text-right">Due Profit</TableHead>
                        <TableHead className="text-right">Loan Balance</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(report.partnerSummaries || []).length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-8 text-xs text-muted-foreground">
                            No partners registered yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        (report.partnerSummaries || []).map((p: any) => (
                          <TableRow key={p._id}>
                            <TableCell>
                              <div className="font-semibold text-sm">{p.name}</div>
                              <div className="text-xs text-muted-foreground">{p.partnerCode}</div>
                            </TableCell>
                            <TableCell className="text-right font-mono text-xs">
                              {p.profitSharePercent}% / {p.lossSharePercent}%
                            </TableCell>
                            <TableCell className="text-right font-semibold">৳{p.capitalBalance.toLocaleString()}</TableCell>
                            <TableCell className="text-right">৳{p.totalProfitEarned.toLocaleString()}</TableCell>
                            <TableCell className="text-right">৳{p.totalProfitPaid.toLocaleString()}</TableCell>
                            <TableCell className="text-right font-bold text-primary">
                              ৳{p.dueProfit.toLocaleString()}
                            </TableCell>
                            <TableCell className="text-right">৳{p.loanBalance.toLocaleString()}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Cash & Bank Accounts */}
          {(activeTab === 'overview' || activeTab === 'cash-bank') && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Cash & Bank Account Balances</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {/* Mobile Card View */}
                <div className="md:hidden print:hidden p-3 space-y-2.5">
                  {(report.accounts || []).length === 0 ? (
                    <div className="text-center py-8 text-xs text-muted-foreground">
                      No Cash/Bank accounts configured yet.
                    </div>
                  ) : (
                    (report.accounts || []).map((a: any) => (
                      <div key={a._id} className="rounded-xl border border-border bg-card p-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-medium text-sm text-foreground truncate">{a.name}</div>
                          <Badge variant="outline" className="capitalize text-[11px] mt-1">{a.type}</Badge>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[11px] text-muted-foreground">Balance</div>
                          <div className="font-semibold text-sm text-foreground">৳{(a.balance || 0).toLocaleString()}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block print:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Account Name</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead className="text-right">Current Balance</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(report.accounts || []).length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center py-8 text-xs text-muted-foreground">
                            No Cash/Bank accounts configured yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        (report.accounts || []).map((a: any) => (
                          <TableRow key={a._id}>
                            <TableCell className="font-medium">{a.name}</TableCell>
                            <TableCell className="capitalize text-xs text-muted-foreground">{a.type}</TableCell>
                            <TableCell className="text-right font-semibold">৳{(a.balance || 0).toLocaleString()}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Customer Receivable & Supplier Payable Details */}
          {activeTab === 'receivable-payable' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Customer Receivables (Pending Dues)</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {/* Mobile Card View */}
                  <div className="md:hidden print:hidden p-3 space-y-2.5">
                    {receivableOrders.length === 0 ? (
                      <div className="text-center py-8 text-xs text-muted-foreground">
                        No pending customer dues.
                      </div>
                    ) : (
                      receivableOrders.map((o: any) => (
                        <div key={o._id} className="rounded-xl border border-border bg-card p-3.5 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="font-mono text-xs font-semibold text-primary">{o.orderCode}</div>
                            <div className="font-medium text-sm text-foreground mt-0.5">{o.customerName}</div>
                            {o.companyName && <div className="text-xs text-muted-foreground">{o.companyName}</div>}
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-[11px] text-muted-foreground">Due</div>
                            <div className="font-semibold text-sm text-primary">৳{o.customerDue.toLocaleString()}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Desktop Table View */}
                  <div className="hidden md:block print:block overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Order</TableHead>
                          <TableHead>Customer</TableHead>
                          <TableHead className="text-right">Due Amount</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {receivableOrders.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={3} className="text-center py-8 text-xs text-muted-foreground">
                              No pending customer dues.
                            </TableCell>
                          </TableRow>
                        ) : (
                          receivableOrders.map((o: any) => (
                            <TableRow key={o._id}>
                              <TableCell className="font-mono text-xs">{o.orderCode}</TableCell>
                              <TableCell className="text-xs">
                                <div className="font-medium">{o.customerName}</div>
                                {o.companyName && <div className="text-muted-foreground">{o.companyName}</div>}
                              </TableCell>
                              <TableCell className="text-right font-semibold text-primary">
                                ৳{o.customerDue.toLocaleString()}
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Supplier Payables</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {/* Mobile Card View */}
                  <div className="md:hidden print:hidden p-3 space-y-2.5">
                    {payableOrders.length === 0 ? (
                      <div className="text-center py-8 text-xs text-muted-foreground">
                        No pending supplier payables.
                      </div>
                    ) : (
                      payableOrders.map((o: any) => (
                        <div key={o._id} className="rounded-xl border border-border bg-card p-3.5 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="font-mono text-xs font-semibold text-primary">{o.orderCode}</div>
                            <div className="font-medium text-sm text-foreground mt-0.5">{o.customerName}</div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-[11px] text-muted-foreground">Payable</div>
                            <div className="font-semibold text-sm text-destructive">৳{o.supplierPayable.toLocaleString()}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Desktop Table View */}
                  <div className="hidden md:block print:block overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Order</TableHead>
                          <TableHead>Customer / Ref</TableHead>
                          <TableHead className="text-right">Payable</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {payableOrders.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={3} className="text-center py-8 text-xs text-muted-foreground">
                              No pending supplier payables.
                            </TableCell>
                          </TableRow>
                        ) : (
                          payableOrders.map((o: any) => (
                            <TableRow key={o._id}>
                              <TableCell className="font-mono text-xs">{o.orderCode}</TableCell>
                              <TableCell className="text-xs">{o.customerName}</TableCell>
                              <TableCell className="text-right font-semibold text-destructive">
                                ৳{o.supplierPayable.toLocaleString()}
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Monthly Financial Breakdown */}
          {(activeTab === 'overview' || activeTab === 'monthly-yearly') && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Monthly & Yearly Financial Summary ({year})</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {/* Mobile Card View */}
                <div className="md:hidden print:hidden p-3 space-y-3">
                  {(report.monthlyBreakdown || []).map((m: any) => (
                    <div key={m.month} className="rounded-xl border border-border bg-card p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-semibold text-sm text-foreground">{m.label}</div>
                        <Badge variant="outline" className="text-xs">{m.orderCount} Orders</Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/40 p-2.5 text-xs">
                        <div>
                          <div className="text-muted-foreground">Sales</div>
                          <div className="font-medium text-foreground mt-0.5">৳{m.sales.toLocaleString()}</div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Purchase</div>
                          <div className="font-medium text-foreground mt-0.5">৳{m.purchase.toLocaleString()}</div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Expenses</div>
                          <div className="font-medium text-foreground mt-0.5">৳{m.expense.toLocaleString()}</div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Net Profit</div>
                          <div className={`font-semibold mt-0.5 ${m.netProfit >= 0 ? 'text-primary' : 'text-destructive'}`}>
                            ৳{m.netProfit.toLocaleString()}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block print:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Month</TableHead>
                        <TableHead className="text-right">Orders</TableHead>
                        <TableHead className="text-right">Sales</TableHead>
                        <TableHead className="text-right">Purchase</TableHead>
                        <TableHead className="text-right">Expenses</TableHead>
                        <TableHead className="text-right">Net Profit</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(report.monthlyBreakdown || []).map((m: any) => (
                        <TableRow key={m.month}>
                          <TableCell className="font-medium">{m.label}</TableCell>
                          <TableCell className="text-right">{m.orderCount}</TableCell>
                          <TableCell className="text-right">৳{m.sales.toLocaleString()}</TableCell>
                          <TableCell className="text-right">৳{m.purchase.toLocaleString()}</TableCell>
                          <TableCell className="text-right">৳{m.expense.toLocaleString()}</TableCell>
                          <TableCell
                            className={`text-right font-semibold ${
                              m.netProfit >= 0 ? 'text-primary' : 'text-destructive'
                            }`}
                          >
                            ৳{m.netProfit.toLocaleString()}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Order-wise Profit & Loss */}
          {(activeTab === 'overview' || activeTab === 'orders') && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Order-wise Profit & Loss</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {/* Mobile Card View */}
                <div className="md:hidden print:hidden p-3 space-y-3">
                  {(report.orderPnL || []).length === 0 ? (
                    <div className="text-center py-8 text-xs text-muted-foreground">
                      No corporate orders in this period.
                    </div>
                  ) : (
                    (report.orderPnL || []).map((o: any) => (
                      <div key={o._id} className="rounded-xl border border-border bg-card p-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-mono text-xs font-bold text-primary">{o.orderCode}</div>
                            <div className="font-semibold text-sm text-foreground mt-0.5">{o.customerName}</div>
                            {o.companyName && <div className="text-xs text-muted-foreground">{o.companyName}</div>}
                          </div>
                          <Badge variant={o.isProfitDistributed ? 'default' : 'secondary'} className="shrink-0 text-xs">
                            {o.isProfitDistributed ? 'Distributed' : 'Pending'}
                          </Badge>
                        </div>

                        <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/40 p-2.5 text-xs">
                          <div>
                            <div className="text-muted-foreground">Sales</div>
                            <div className="font-medium text-foreground mt-0.5">৳{(o.totalSales || 0).toLocaleString()}</div>
                          </div>
                          <div>
                            <div className="text-muted-foreground">Purchase</div>
                            <div className="font-medium text-foreground mt-0.5">৳{(o.totalPurchaseCost || 0).toLocaleString()}</div>
                          </div>
                          <div>
                            <div className="text-muted-foreground">Extra Exp.</div>
                            <div className="font-medium text-foreground mt-0.5">৳{(o.totalExtraExpenses || 0).toLocaleString()}</div>
                          </div>
                          <div>
                            <div className="text-muted-foreground">Net Profit</div>
                            <div className={`font-bold mt-0.5 ${(o.netProfit || 0) >= 0 ? 'text-primary' : 'text-destructive'}`}>
                              ৳{(o.netProfit || 0).toLocaleString()}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block print:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Order</TableHead>
                        <TableHead>Customer</TableHead>
                        <TableHead className="text-right">Sales</TableHead>
                        <TableHead className="text-right">Purchase</TableHead>
                        <TableHead className="text-right">Extra Exp.</TableHead>
                        <TableHead className="text-right">Net Profit</TableHead>
                        <TableHead>Distributed</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(report.orderPnL || []).length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-8 text-xs text-muted-foreground">
                            No corporate orders in this period.
                          </TableCell>
                        </TableRow>
                      ) : (
                        (report.orderPnL || []).map((o: any) => (
                          <TableRow key={o._id}>
                            <TableCell className="font-mono text-xs">{o.orderCode}</TableCell>
                            <TableCell className="text-xs">
                              <div className="font-semibold">{o.customerName}</div>
                              {o.companyName && <div className="text-muted-foreground">{o.companyName}</div>}
                            </TableCell>
                            <TableCell className="text-right">৳{(o.totalSales || 0).toLocaleString()}</TableCell>
                            <TableCell className="text-right">৳{(o.totalPurchaseCost || 0).toLocaleString()}</TableCell>
                            <TableCell className="text-right">৳{(o.totalExtraExpenses || 0).toLocaleString()}</TableCell>
                            <TableCell
                              className={`text-right font-bold ${
                                (o.netProfit || 0) >= 0 ? 'text-primary' : 'text-destructive'
                              }`}
                            >
                              ৳{(o.netProfit || 0).toLocaleString()}
                            </TableCell>
                            <TableCell>
                              <Badge variant={o.isProfitDistributed ? 'default' : 'secondary'}>
                                {o.isProfitDistributed ? 'Distributed' : 'Pending'}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

export default function AdminMagpieReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      }
    >
      <MagpieReportsContent />
    </Suspense>
  );
}
