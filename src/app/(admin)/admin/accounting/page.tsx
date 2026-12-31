'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Scale,
  FileSpreadsheet,
  Landmark,
  Lock,
  Plus,
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Download,
  Printer,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import Swal from 'sweetalert2';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';

interface COAAccount {
  _id: string;
  code: string;
  name: string;
  type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
  subType: string;
  normalBalance: 'debit' | 'credit';
  openingBalance: number;
  currentBalance: number;
  isSystem: boolean;
  isActive: boolean;
  description?: string;
}

interface JournalLine {
  accountId: string;
  accountCode: string;
  accountName: string;
  accountType: string;
  debit: number;
  credit: number;
  memo?: string;
}

interface JournalEntryItem {
  _id: string;
  entryCode: string;
  date: string;
  fiscalYear: number;
  entryType: string;
  description: string;
  referenceCode?: string;
  lines: JournalLine[];
  totalDebit: number;
  totalCredit: number;
  status: 'posted' | 'reversed';
  reversalReason?: string;
  createdByEmail?: string;
}

const fmt = (n: number) =>
  `৳${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function DoubleEntryAccountingPage() {
  const [activeTab, setActiveTab] = useState('coa');
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<COAAccount[]>([]);
  const [journals, setJournals] = useState<JournalEntryItem[]>([]);
  const [statements, setStatements] = useState<any>(null);
  const [reconciliations, setReconciliations] = useState<any[]>([]);
  const [closedYears, setClosedYears] = useState<any[]>([]);

  // General Ledger filter
  const [glAccountId, setGlAccountId] = useState<string>('');
  const [glRows, setGlRows] = useState<any[]>([]);
  const [glAccountInfo, setGlAccountInfo] = useState<COAAccount | null>(null);

  // Statement Date filters
  const currentYear = new Date().getFullYear();
  const [fromDate, setFromDate] = useState(`${currentYear}-01-01`);
  const [toDate, setToDate] = useState(`${currentYear}-12-31`);

  // New COA Account form
  const [newCoa, setNewCoa] = useState({
    code: '',
    name: '',
    type: 'expense' as COAAccount['type'],
    subType: 'operating_expense',
    description: '',
  });

  // New Journal Entry form
  const [journalForm, setJournalForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    entryType: 'manual',
    description: '',
    referenceCode: '',
    lines: [
      { accountId: '', debit: '', credit: '', memo: '' },
      { accountId: '', debit: '', credit: '', memo: '' },
    ],
  });

  // Bank Reconciliation form
  const [recForm, setRecForm] = useState({
    accountId: '',
    statementDate: new Date().toISOString().slice(0, 10),
    statementClosingBalance: '',
    notes: '',
    unmatchedBankItems: [] as { date: string; description: string; amount: string; type: 'deposit' | 'withdrawal' }[],
  });

  // Year Closing form
  const [closingYear, setClosingYear] = useState(String(currentYear - 1));
  const [closingNotes, setClosingNotes] = useState('');

  const loadCoreData = useCallback(async () => {
    setLoading(true);
    try {
      const [coaRes, jrnRes, stmtRes, recRes, yrRes] = await Promise.all([
        fetch('/api/admin/accounting/coa'),
        fetch('/api/admin/accounting/journals?limit=100'),
        fetch(`/api/admin/accounting/statements?fromDate=${fromDate}&toDate=${toDate}&asOfDate=${toDate}`),
        fetch('/api/admin/accounting/bank-reconciliation'),
        fetch('/api/admin/accounting/year-closing'),
      ]);

      const [coaData, jrnData, stmtData, recData, yrData] = await Promise.all([
        coaRes.json(),
        jrnRes.json(),
        stmtRes.json(),
        recRes.json(),
        yrRes.json(),
      ]);

      if (coaData.success) {
        setAccounts(coaData.accounts || []);
        if (!glAccountId && coaData.accounts?.length > 0) {
          setGlAccountId(coaData.accounts[0]._id);
        }
        const bankAcc = (coaData.accounts || []).find((a: COAAccount) => a.subType === 'bank');
        if (!recForm.accountId && bankAcc) {
          setRecForm((prev) => ({ ...prev, accountId: bankAcc._id }));
        }
      }
      if (jrnData.success) setJournals(jrnData.entries || []);
      if (stmtData.success) setStatements(stmtData);
      if (recData.success) setReconciliations(recData.reconciliations || []);
      if (yrData.success) setClosedYears(yrData.closedYears || []);
    } catch {
      toast.error('Failed to load accounting data');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    loadCoreData();
  }, [loadCoreData]);

  const loadGeneralLedger = useCallback(async (accId: string) => {
    if (!accId) return;
    try {
      const res = await fetch(
        `/api/admin/accounting/journals?accountId=${accId}&fromDate=${fromDate}&toDate=${toDate}&limit=300`
      );
      const data = await res.json();
      if (data.success) {
        setGlRows(data.generalLedger || []);
        setGlAccountInfo(data.ledgerAccount || null);
      }
    } catch {
      toast.error('Failed to load general ledger');
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    if (activeTab === 'gl' && glAccountId) {
      loadGeneralLedger(glAccountId);
    }
  }, [activeTab, glAccountId, loadGeneralLedger]);

  // Create COA Account
  const handleCreateCoa = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/accounting/coa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCoa),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create account');
      toast.success(`Account ${data.account.code} created`);
      setNewCoa({ code: '', name: '', type: 'expense', subType: 'operating_expense', description: '' });
      loadCoreData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  // Journal line helpers
  const totalDebit = journalForm.lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
  const totalCredit = journalForm.lines.reduce((s, l) => s + (Number(l.credit) || 0), 0);
  const isJournalBalanced = totalDebit > 0 && Math.abs(totalDebit - totalCredit) < 0.005;

  const handlePostJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isJournalBalanced) {
      toast.error('Total Debit must equal Total Credit before posting.');
      return;
    }

    try {
      const res = await fetch('/api/admin/accounting/journals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: journalForm.date,
          entryType: journalForm.entryType,
          description: journalForm.description,
          referenceCode: journalForm.referenceCode || undefined,
          lines: journalForm.lines
            .filter((l) => l.accountId && (Number(l.debit) > 0 || Number(l.credit) > 0))
            .map((l) => ({
              accountId: l.accountId,
              debit: Number(l.debit) || 0,
              credit: Number(l.credit) || 0,
              memo: l.memo,
            })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to post journal');
      toast.success(`Posted Journal ${data.entry.entryCode}`);
      setJournalForm({
        date: new Date().toISOString().slice(0, 10),
        entryType: 'manual',
        description: '',
        referenceCode: '',
        lines: [
          { accountId: '', debit: '', credit: '', memo: '' },
          { accountId: '', debit: '', credit: '', memo: '' },
        ],
      });
      loadCoreData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleReverseJournal = async (entry: JournalEntryItem) => {
    const result = await Swal.fire({
      title: `Reverse ${entry.entryCode}?`,
      text: 'Posted financial entries cannot be deleted. Enter a mandatory reason to post an exact mirror Reversal Entry.',
      input: 'textarea',
      inputPlaceholder: 'Reason for reversal / adjustment...',
      showCancelButton: true,
      confirmButtonText: 'Post Reversal Entry',
      inputValidator: (val) => (!val?.trim() ? 'Reversal reason is mandatory!' : null),
    });

    if (!result.isConfirmed) return;

    try {
      const res = await fetch(`/api/admin/accounting/journals/${entry._id}/reverse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: result.value }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to reverse entry');
      Swal.fire('Reversed!', `Reversal journal ${data.reversalEntry.entryCode} has been posted.`, 'success');
      loadCoreData();
    } catch (err: any) {
      Swal.fire('Error', err.message, 'error');
    }
  };

  const handleSaveReconciliation = async (finalize: boolean) => {
    if (!recForm.accountId || !recForm.statementClosingBalance) {
      toast.error('Select a bank/cash account and enter statement closing balance');
      return;
    }
    try {
      const res = await fetch('/api/admin/accounting/bank-reconciliation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: recForm.accountId,
          statementDate: recForm.statementDate,
          statementClosingBalance: Number(recForm.statementClosingBalance),
          notes: recForm.notes,
          unmatchedBankItems: recForm.unmatchedBankItems
            .filter((i) => i.description && Number(i.amount) > 0)
            .map((i) => ({ ...i, amount: Number(i.amount) })),
          finalize,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reconciliation failed');
      toast.success(
        `Saved ${data.reconciliation.reconciliationCode} (${data.reconciliation.status.toUpperCase()})`
      );
      setRecForm((prev) => ({ ...prev, statementClosingBalance: '', notes: '', unmatchedBankItems: [] }));
      loadCoreData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleCloseFiscalYear = async () => {
    const confirm = await Swal.fire({
      title: `Close Financial Year ${closingYear}?`,
      text: `This will transfer FY ${closingYear} Revenue & Expenses to Retained Earnings (3100) and permanently LOCK all entries in ${closingYear}.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: `Yes, Close & Lock FY ${closingYear}`,
    });
    if (!confirm.isConfirmed) return;

    try {
      const res = await fetch('/api/admin/accounting/year-closing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fiscalYear: Number(closingYear), notes: closingNotes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to close year');
      Swal.fire('Financial Year Closed', `FY ${closingYear} has been closed and locked.`, 'success');
      setClosingNotes('');
      loadCoreData();
    } catch (err: any) {
      Swal.fire('Error', err.message, 'error');
    }
  };

  const exportCsv = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const csv = [headers, ...rows]
      .map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Scale className="h-5 w-5 md:h-6 md:w-6 text-primary shrink-0" />
            Double-Entry Accounting &amp; Financial Statements
          </h1>
          <p className="hidden md:block text-sm text-muted-foreground">
            Chart of Accounts, ACID Journal Entries, General Ledger, Trial Balance, Balance Sheet, Cash Flow, Bank Reconciliation &amp; Year Closing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-36"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-36"
          />
          <Button variant="outline" size="sm" onClick={loadCoreData} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4 mr-1" />
            Print / PDF
          </Button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      {statements && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Assets (As of {toDate})</CardDescription>
              <CardTitle className="text-xl">{fmt(statements.balanceSheet?.totalAssets || 0)}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Liabilities</CardDescription>
              <CardTitle className="text-xl">{fmt(statements.balanceSheet?.totalLiabilities || 0)}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Period Net Profit / (Loss)</CardDescription>
              <CardTitle className="text-xl">{fmt(statements.profitAndLoss?.netProfit || 0)}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Trial Balance Status</CardDescription>
              <CardTitle className="text-base flex items-center gap-2">
                {statements.trialBalance?.isBalanced ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-primary" />
                    <span>Balanced</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-5 w-5 text-destructive" />
                    <span>Out of Balance</span>
                  </>
                )}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="flex w-full !h-auto flex-wrap justify-start gap-1.5 p-1.5">
          <TabsTrigger value="coa" className="text-xs sm:text-sm">Chart of Accounts</TabsTrigger>
          <TabsTrigger value="journals" className="text-xs sm:text-sm">Journals &amp; Opening</TabsTrigger>
          <TabsTrigger value="gl" className="text-xs sm:text-sm">General Ledger</TabsTrigger>
          <TabsTrigger value="statements" className="text-xs sm:text-sm">Financial Statements</TabsTrigger>
          <TabsTrigger value="reconciliation" className="text-xs sm:text-sm">Bank Reconciliation</TabsTrigger>
          <TabsTrigger value="closing" className="text-xs sm:text-sm">Year Closing</TabsTrigger>
        </TabsList>

        {/* 1. CHART OF ACCOUNTS */}
        <TabsContent value="coa" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Add Custom Account to Chart of Accounts</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateCoa} className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
                <div>
                  <Label>Code</Label>
                  <Input
                    placeholder="e.g. 5120"
                    value={newCoa.code}
                    onChange={(e) => setNewCoa({ ...newCoa, code: e.target.value })}
                    required
                  />
                </div>
                <div className="md:col-span-2">
                  <Label>Account Name</Label>
                  <Input
                    placeholder="e.g. Office Rent Expense"
                    value={newCoa.name}
                    onChange={(e) => setNewCoa({ ...newCoa, name: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label>Type</Label>
                  <Select
                    value={newCoa.type}
                    onValueChange={(v) => setNewCoa({ ...newCoa, type: v as COAAccount['type'] })}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="asset">Asset</SelectItem>
                      <SelectItem value="liability">Liability</SelectItem>
                      <SelectItem value="equity">Equity</SelectItem>
                      <SelectItem value="revenue">Revenue</SelectItem>
                      <SelectItem value="expense">Expense</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Description</Label>
                  <Input
                    placeholder="Optional note"
                    value={newCoa.description}
                    onChange={(e) => setNewCoa({ ...newCoa, description: e.target.value })}
                  />
                </div>
                <Button type="submit">
                  <Plus className="h-4 w-4 mr-1" /> Add Account
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-base">Chart of Accounts ({accounts.length})</CardTitle>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  exportCsv(
                    'magpie-chart-of-accounts.csv',
                    ['Code', 'Name', 'Type', 'Normal Balance', 'Opening Balance', 'Current Balance'],
                    accounts.map((a) => [a.code, a.name, a.type, a.normalBalance, a.openingBalance, a.currentBalance])
                  )
                }
              >
                <Download className="h-4 w-4 mr-1" /> Export CSV
              </Button>
            </CardHeader>
            <CardContent>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Code</TableHead>
                      <TableHead>Account Name</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Normal</TableHead>
                      <TableHead className="text-right">Opening Balance</TableHead>
                      <TableHead className="text-right">Current Balance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {accounts.map((acc) => (
                      <TableRow key={acc._id}>
                        <TableCell className="font-mono font-semibold">{acc.code}</TableCell>
                        <TableCell>
                          <div className="font-medium">{acc.name}</div>
                          {acc.description && (
                            <div className="text-xs text-muted-foreground">{acc.description}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="uppercase text-xs">{acc.type}</Badge>
                        </TableCell>
                        <TableCell className="capitalize text-xs text-muted-foreground">{acc.normalBalance}</TableCell>
                        <TableCell className="text-right font-mono">{fmt(acc.openingBalance)}</TableCell>
                        <TableCell className="text-right font-mono font-semibold">{fmt(acc.currentBalance)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {/* Mobile Cards */}
              <div className="block md:hidden space-y-3">
                {accounts.map((acc) => (
                  <div key={acc._id} className="p-3.5 rounded-xl border border-border bg-card space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-xs font-bold text-primary">{acc.code}</span>
                        <p className="font-semibold text-sm text-foreground">{acc.name}</p>
                        {acc.description && (
                          <p className="text-xs text-muted-foreground mt-0.5">{acc.description}</p>
                        )}
                      </div>
                      <Badge variant="outline" className="uppercase text-[10px] shrink-0">{acc.type}</Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border text-xs">
                      <div className="rounded-lg bg-muted/40 p-2">
                        <span className="text-muted-foreground block">Opening Balance</span>
                        <span className="font-mono font-medium text-foreground">{fmt(acc.openingBalance)}</span>
                      </div>
                      <div className="rounded-lg bg-muted/40 p-2">
                        <span className="text-muted-foreground block">Current Balance</span>
                        <span className="font-mono font-bold text-primary">{fmt(acc.currentBalance)}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>Normal Balance</span>
                      <span className="capitalize font-medium text-foreground">{acc.normalBalance}</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2. JOURNAL ENTRIES & OPENING BALANCE */}
        <TabsContent value="journals" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Post Double-Entry Journal (Manual / Opening Balance / VAT / Adjustment)</CardTitle>
              <CardDescription className="hidden md:block">
                Every entry enforces Total Debit === Total Credit atomically. Posted entries are locked and can only be corrected via Reversal Entry.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePostJournal} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <Label>Date</Label>
                    <Input
                      type="date"
                      value={journalForm.date}
                      onChange={(e) => setJournalForm({ ...journalForm, date: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Label>Entry Type</Label>
                    <Select
                      value={journalForm.entryType}
                      onValueChange={(v) => setJournalForm({ ...journalForm, entryType: v || 'manual' })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="manual">Manual Journal</SelectItem>
                        <SelectItem value="opening_balance">Opening Balance Entry</SelectItem>
                        <SelectItem value="customer_advance">Customer Advance</SelectItem>
                        <SelectItem value="supplier_advance">Supplier Advance</SelectItem>
                        <SelectItem value="tax_adjustment">VAT / Tax Adjustment</SelectItem>
                        <SelectItem value="expense">Operating Expense</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Reference Code (Optional)</Label>
                    <Input
                      placeholder="INV / PO / Voucher #"
                      value={journalForm.referenceCode}
                      onChange={(e) => setJournalForm({ ...journalForm, referenceCode: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Description</Label>
                    <Input
                      placeholder="Narration / Purpose"
                      value={journalForm.description}
                      onChange={(e) => setJournalForm({ ...journalForm, description: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="border rounded-md p-3 space-y-3">
                  <div className="hidden md:grid grid-cols-12 gap-2 text-xs font-semibold text-muted-foreground">
                    <div className="col-span-4">Account</div>
                    <div className="col-span-2">Debit (৳)</div>
                    <div className="col-span-2">Credit (৳)</div>
                    <div className="col-span-3">Line Memo</div>
                    <div className="col-span-1"></div>
                  </div>
                  {journalForm.lines.map((line, idx) => (
                    <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center p-2.5 md:p-0 rounded-lg border md:border-0 bg-muted/20 md:bg-transparent">
                      <div className="md:col-span-4">
                        <Select
                          value={line.accountId}
                          onValueChange={(v) => {
                            const next = [...journalForm.lines];
                            next[idx] = { ...next[idx], accountId: v || '' };
                            setJournalForm({ ...journalForm, lines: next });
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select COA account">
                              {(() => {
                                const sel = accounts.find((a) => a._id === line.accountId);
                                return sel ? `${sel.code} — ${sel.name}` : undefined;
                              })()}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {accounts.map((a) => (
                              <SelectItem key={a._id} value={a._id}>
                                {a.code} — {a.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="md:col-span-2">
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Debit 0.00"
                          value={line.debit}
                          onChange={(e) => {
                            const next = [...journalForm.lines];
                            next[idx] = { ...next[idx], debit: e.target.value, credit: e.target.value ? '' : next[idx].credit };
                            setJournalForm({ ...journalForm, lines: next });
                          }}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Credit 0.00"
                          value={line.credit}
                          onChange={(e) => {
                            const next = [...journalForm.lines];
                            next[idx] = { ...next[idx], credit: e.target.value, debit: e.target.value ? '' : next[idx].debit };
                            setJournalForm({ ...journalForm, lines: next });
                          }}
                        />
                      </div>
                      <div className="md:col-span-3">
                        <Input
                          placeholder="Line memo"
                          value={line.memo}
                          onChange={(e) => {
                            const next = [...journalForm.lines];
                            next[idx] = { ...next[idx], memo: e.target.value };
                            setJournalForm({ ...journalForm, lines: next });
                          }}
                        />
                      </div>
                      <div className="md:col-span-1 flex justify-end">
                        {journalForm.lines.length > 2 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              const next = journalForm.lines.filter((_, i) => i !== idx);
                              setJournalForm({ ...journalForm, lines: next });
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                  <div className="flex flex-wrap items-center justify-between pt-2 border-t gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setJournalForm({
                          ...journalForm,
                          lines: [...journalForm.lines, { accountId: '', debit: '', credit: '', memo: '' }],
                        })
                      }
                    >
                      <Plus className="h-4 w-4 mr-1" /> Add Line
                    </Button>
                    <div className="flex items-center gap-4 text-sm font-mono">
                      <span>Debit: <strong>{fmt(totalDebit)}</strong></span>
                      <span>Credit: <strong>{fmt(totalCredit)}</strong></span>
                      <Badge variant={isJournalBalanced ? 'default' : 'destructive'}>
                        {isJournalBalanced ? 'Balanced' : `Diff: ${fmt(Math.abs(totalDebit - totalCredit))}`}
                      </Badge>
                    </div>
                  </div>
                </div>

                <Button type="submit" disabled={!isJournalBalanced}>
                  <BookOpen className="h-4 w-4 mr-1" /> Post Double-Entry Journal
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Posted Journal Entries ({journals.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Code &amp; Date</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Description &amp; Lines</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {journals.map((j) => (
                      <TableRow key={j._id}>
                        <TableCell className="whitespace-nowrap">
                          <div className="font-mono font-semibold text-xs">{j.entryCode}</div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(j.date).toLocaleDateString()}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">{j.entryType}</Badge>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-sm">{j.description}</div>
                          <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                            {j.lines.map((l, i) => (
                              <div key={i} className="font-mono">
                                {l.accountCode} {l.accountName}:{' '}
                                {l.debit > 0 ? `Dr ${fmt(l.debit)}` : `Cr ${fmt(l.credit)}`}
                              </div>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold">
                          {fmt(j.totalDebit)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={j.status === 'reversed' ? 'destructive' : 'secondary'}>
                            {j.status === 'reversed' ? 'Reversed' : 'Posted (Locked)'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {j.status === 'posted' && j.entryType !== 'reversal' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleReverseJournal(j)}
                            >
                              <RotateCcw className="h-3.5 w-3.5 mr-1" /> Reverse
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                    {journals.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                          No journal entries posted yet.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
              {/* Mobile Cards */}
              <div className="block md:hidden space-y-3">
                {journals.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8 text-sm">No journal entries posted yet.</p>
                ) : (
                  journals.map((j) => (
                    <div key={j._id} className="p-3.5 rounded-xl border border-border bg-card space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-mono text-xs font-bold text-primary block truncate">{j.entryCode}</span>
                          <span className="text-xs text-muted-foreground">{new Date(j.date).toLocaleDateString()}</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Badge variant="outline" className="text-[10px]">{j.entryType}</Badge>
                          <Badge variant={j.status === 'reversed' ? 'destructive' : 'secondary'} className="text-[10px]">
                            {j.status === 'reversed' ? 'Reversed' : 'Posted'}
                          </Badge>
                        </div>
                      </div>
                      <p className="font-medium text-sm text-foreground">{j.description}</p>
                      <div className="space-y-1 text-xs text-muted-foreground bg-muted/40 p-2 rounded-lg font-mono">
                        {j.lines.map((l, i) => (
                          <div key={i} className="flex justify-between gap-2">
                            <span className="truncate">{l.accountCode} {l.accountName}</span>
                            <span className="shrink-0 text-foreground">{l.debit > 0 ? `Dr ${fmt(l.debit)}` : `Cr ${fmt(l.credit)}`}</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
                        <div>
                          <span className="text-[11px] text-muted-foreground block">Total</span>
                          <span className="font-mono font-bold text-sm text-primary">{fmt(j.totalDebit)}</span>
                        </div>
                        {j.status === 'posted' && j.entryType !== 'reversal' && (
                          <Button variant="outline" size="sm" onClick={() => handleReverseJournal(j)}>
                            <RotateCcw className="h-3.5 w-3.5 mr-1" /> Reverse
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 3. GENERAL LEDGER */}
        <TabsContent value="gl" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-base">General Ledger (Account Statement)</CardTitle>
                <CardDescription className="hidden md:block">Chronological running balance for any Chart of Account.</CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={glAccountId} onValueChange={(v) => setGlAccountId(v || '')}>
                  <SelectTrigger className="w-full sm:w-72">
                    <SelectValue placeholder="Choose account">
                      {(() => {
                        const sel = accounts.find((a) => a._id === glAccountId);
                        return sel ? `${sel.code} — ${sel.name}` : undefined;
                      })()}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.map((a) => (
                      <SelectItem key={a._id} value={a._id}>
                        {a.code} — {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    exportCsv(
                      `general-ledger-${glAccountInfo?.code || 'account'}.csv`,
                      ['Date', 'Entry Code', 'Description', 'Debit', 'Credit', 'Running Balance'],
                      glRows.map((r) => [
                        new Date(r.date).toLocaleDateString(),
                        r.entryCode,
                        r.description,
                        r.debit,
                        r.credit,
                        r.runningBalance,
                      ])
                    )
                  }
                >
                  <Download className="h-4 w-4 mr-1" /> CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Journal</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Debit</TableHead>
                      <TableHead className="text-right">Credit</TableHead>
                      <TableHead className="text-right">Running Balance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {glRows.map((row, i) => (
                      <TableRow key={i}>
                        <TableCell className="whitespace-nowrap text-xs">
                          {new Date(row.date).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="font-mono text-xs">{row.entryCode}</TableCell>
                        <TableCell className="text-sm">{row.description}</TableCell>
                        <TableCell className="text-right font-mono">{row.debit > 0 ? fmt(row.debit) : '—'}</TableCell>
                        <TableCell className="text-right font-mono">{row.credit > 0 ? fmt(row.credit) : '—'}</TableCell>
                        <TableCell className="text-right font-mono font-semibold">{fmt(row.runningBalance)}</TableCell>
                      </TableRow>
                    ))}
                    {glRows.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                          No ledger transactions for this account in the selected date range.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
              {/* Mobile Cards */}
              <div className="block md:hidden space-y-3">
                {glRows.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8 text-sm">No ledger transactions in this date range.</p>
                ) : (
                  glRows.map((row, i) => (
                    <div key={i} className="p-3.5 rounded-xl border border-border bg-card space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-bold text-primary truncate">{row.entryCode}</span>
                        <span className="text-muted-foreground shrink-0">{new Date(row.date).toLocaleDateString()}</span>
                      </div>
                      <p className="text-sm font-medium text-foreground">{row.description}</p>
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border text-xs">
                        <div className="rounded-lg bg-muted/40 p-2">
                          <span className="text-muted-foreground block">Debit</span>
                          <span className="font-mono font-medium text-foreground">{row.debit > 0 ? fmt(row.debit) : '—'}</span>
                        </div>
                        <div className="rounded-lg bg-muted/40 p-2">
                          <span className="text-muted-foreground block">Credit</span>
                          <span className="font-mono font-medium text-foreground">{row.credit > 0 ? fmt(row.credit) : '—'}</span>
                        </div>
                        <div className="col-span-2 flex items-center justify-between rounded-lg bg-muted/40 px-2.5 py-2">
                          <span className="text-muted-foreground">Running Balance</span>
                          <span className="font-mono font-bold text-primary">{fmt(row.runningBalance)}</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 4. FINANCIAL STATEMENTS */}
        <TabsContent value="statements" className="space-y-6">
          {statements && (
            <>
              {/* Trial Balance */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <FileSpreadsheet className="h-4 w-4 text-primary" /> Trial Balance (As of {toDate})
                    </CardTitle>
                  </div>
                  <Badge variant={statements.trialBalance.isBalanced ? 'default' : 'destructive'}>
                    {statements.trialBalance.isBalanced ? 'Balanced (Dr = Cr)' : 'Unbalanced'}
                  </Badge>
                </CardHeader>
                <CardContent>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Code</TableHead>
                          <TableHead>Account</TableHead>
                          <TableHead className="text-right">Debit Balance</TableHead>
                          <TableHead className="text-right">Credit Balance</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {statements.trialBalance.rows.map((r: any) => (
                          <TableRow key={r.accountId}>
                            <TableCell className="font-mono">{r.code}</TableCell>
                            <TableCell>{r.name}</TableCell>
                            <TableCell className="text-right font-mono">{r.debitBalance > 0 ? fmt(r.debitBalance) : '—'}</TableCell>
                            <TableCell className="text-right font-mono">{r.creditBalance > 0 ? fmt(r.creditBalance) : '—'}</TableCell>
                          </TableRow>
                        ))}
                        <TableRow className="font-bold bg-muted/40">
                          <TableCell colSpan={2}>Total</TableCell>
                          <TableCell className="text-right font-mono">{fmt(statements.trialBalance.totalDebit)}</TableCell>
                          <TableCell className="text-right font-mono">{fmt(statements.trialBalance.totalCredit)}</TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>
                  {/* Mobile Cards */}
                  <div className="block md:hidden space-y-2.5">
                    {statements.trialBalance.rows.map((r: any) => (
                      <div key={r.accountId} className="p-3 rounded-xl border border-border bg-card space-y-2">
                        <div className="flex items-start justify-between gap-2 text-sm">
                          <span className="font-semibold text-foreground">{r.name}</span>
                          <span className="font-mono text-xs text-primary shrink-0">{r.code}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border text-xs">
                          <div className="rounded-lg bg-muted/40 p-2">
                            <span className="text-muted-foreground block">Debit Balance</span>
                            <span className="font-mono font-medium text-foreground">{r.debitBalance > 0 ? fmt(r.debitBalance) : '—'}</span>
                          </div>
                          <div className="rounded-lg bg-muted/40 p-2">
                            <span className="text-muted-foreground block">Credit Balance</span>
                            <span className="font-mono font-medium text-foreground">{r.creditBalance > 0 ? fmt(r.creditBalance) : '—'}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                    <div className="p-3 rounded-xl border border-border bg-muted/40 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-muted-foreground block">Total Debit</span>
                        <span className="font-mono font-bold text-foreground">{fmt(statements.trialBalance.totalDebit)}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-muted-foreground block">Total Credit</span>
                        <span className="font-mono font-bold text-foreground">{fmt(statements.trialBalance.totalCredit)}</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Profit & Loss */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Profit & Loss Statement ({fromDate} to {toDate})</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <h4 className="text-xs font-bold uppercase text-muted-foreground mb-2">Revenue</h4>
                      {statements.profitAndLoss.revenueItems.map((i: any) => (
                        <div key={i.code} className="flex justify-between text-sm py-1 border-b border-border/50">
                          <span>{i.code} — {i.name}</span>
                          <span className="font-mono">{fmt(i.amount)}</span>
                        </div>
                      ))}
                      <div className="flex justify-between font-semibold text-sm pt-2">
                        <span>Total Revenue</span>
                        <span className="font-mono">{fmt(statements.profitAndLoss.totalRevenue)}</span>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-xs font-bold uppercase text-muted-foreground mb-2">Expenses</h4>
                      {statements.profitAndLoss.expenseItems.map((i: any) => (
                        <div key={i.code} className="flex justify-between text-sm py-1 border-b border-border/50">
                          <span>{i.code} — {i.name}</span>
                          <span className="font-mono">{fmt(i.amount)}</span>
                        </div>
                      ))}
                      <div className="flex justify-between font-semibold text-sm pt-2">
                        <span>Total Expenses</span>
                        <span className="font-mono">{fmt(statements.profitAndLoss.totalExpense)}</span>
                      </div>
                    </div>

                    <div className="flex justify-between font-bold text-base p-3 rounded-md bg-muted">
                      <span>Net Profit / (Loss)</span>
                      <span className="font-mono">{fmt(statements.profitAndLoss.netProfit)}</span>
                    </div>
                  </CardContent>
                </Card>

                {/* Balance Sheet */}
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="text-base">Balance Sheet (As of {toDate})</CardTitle>
                    <Badge variant={statements.balanceSheet.isBalanced ? 'default' : 'destructive'}>
                      {statements.balanceSheet.isBalanced ? 'A = L + E OK' : 'Check Variance'}
                    </Badge>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <h4 className="text-xs font-bold uppercase text-muted-foreground mb-1">Assets</h4>
                      {statements.balanceSheet.assetItems.map((i: any) => (
                        <div key={i.code} className="flex justify-between text-sm py-1 border-b border-border/50">
                          <span>{i.code} — {i.name}</span>
                          <span className="font-mono">{fmt(i.balance)}</span>
                        </div>
                      ))}
                      <div className="flex justify-between font-bold text-sm pt-2">
                        <span>Total Assets</span>
                        <span className="font-mono">{fmt(statements.balanceSheet.totalAssets)}</span>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-xs font-bold uppercase text-muted-foreground mb-1">Liabilities</h4>
                      {statements.balanceSheet.liabilityItems.map((i: any) => (
                        <div key={i.code} className="flex justify-between text-sm py-1 border-b border-border/50">
                          <span>{i.code} — {i.name}</span>
                          <span className="font-mono">{fmt(i.balance)}</span>
                        </div>
                      ))}
                      <div className="flex justify-between font-semibold text-sm pt-2">
                        <span>Total Liabilities</span>
                        <span className="font-mono">{fmt(statements.balanceSheet.totalLiabilities)}</span>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-xs font-bold uppercase text-muted-foreground mb-1">Equity</h4>
                      {statements.balanceSheet.equityItems.map((i: any) => (
                        <div key={i.code} className="flex justify-between text-sm py-1 border-b border-border/50">
                          <span>{i.code} — {i.name}</span>
                          <span className="font-mono">{fmt(i.balance)}</span>
                        </div>
                      ))}
                      <div className="flex justify-between text-sm py-1 border-b border-border/50">
                        <span>Current Period Earnings (Unclosed)</span>
                        <span className="font-mono">{fmt(statements.balanceSheet.currentPeriodEarnings)}</span>
                      </div>
                      <div className="flex justify-between font-bold text-sm pt-2">
                        <span>Total Liabilities & Equity</span>
                        <span className="font-mono">{fmt(statements.balanceSheet.totalLiabilitiesAndEquity)}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Cash Flow Statement */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Cash Flow Statement ({fromDate} to {toDate})</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="p-3 rounded-md border">
                    <div className="text-xs text-muted-foreground">Operating Activities</div>
                    <div className="text-lg font-bold font-mono mt-1">{fmt(statements.cashFlow.operating.net)}</div>
                    <div className="text-xs text-muted-foreground mt-1">
                      In: {fmt(statements.cashFlow.operating.inflow)} | Out: {fmt(statements.cashFlow.operating.outflow)}
                    </div>
                  </div>
                  <div className="p-3 rounded-md border">
                    <div className="text-xs text-muted-foreground">Investing Activities</div>
                    <div className="text-lg font-bold font-mono mt-1">{fmt(statements.cashFlow.investing.net)}</div>
                    <div className="text-xs text-muted-foreground mt-1">
                      In: {fmt(statements.cashFlow.investing.inflow)} | Out: {fmt(statements.cashFlow.investing.outflow)}
                    </div>
                  </div>
                  <div className="p-3 rounded-md border">
                    <div className="text-xs text-muted-foreground">Financing Activities</div>
                    <div className="text-lg font-bold font-mono mt-1">{fmt(statements.cashFlow.financing.net)}</div>
                    <div className="text-xs text-muted-foreground mt-1">
                      In: {fmt(statements.cashFlow.financing.inflow)} | Out: {fmt(statements.cashFlow.financing.outflow)}
                    </div>
                  </div>
                  <div className="p-3 rounded-md bg-muted">
                    <div className="text-xs text-muted-foreground">Ending Cash & Bank Balance</div>
                    <div className="text-lg font-bold font-mono mt-1">{fmt(statements.cashFlow.endingCashBalance)}</div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Net Change: {fmt(statements.cashFlow.netCashChange)}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* 5. BANK RECONCILIATION */}
        <TabsContent value="reconciliation" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Landmark className="h-4 w-4 text-primary" /> New Bank Reconciliation
              </CardTitle>
              <CardDescription className="hidden md:block">Match your Bank Statement closing balance against your General Ledger book balance.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <Label>Bank / Cash / MFS Account</Label>
                  <Select
                    value={recForm.accountId}
                    onValueChange={(v) => setRecForm({ ...recForm, accountId: v || '' })}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select account">
                        {(() => {
                          const sel = accounts.find((a) => a._id === recForm.accountId);
                          return sel ? `${sel.code} — ${sel.name} (${fmt(sel.currentBalance)})` : undefined;
                        })()}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {accounts
                        .filter((a) => ['bank', 'cash', 'mfs'].includes(a.subType))
                        .map((a) => (
                          <SelectItem key={a._id} value={a._id}>
                            {a.code} — {a.name} ({fmt(a.currentBalance)})
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Statement Date</Label>
                  <Input
                    type="date"
                    value={recForm.statementDate}
                    onChange={(e) => setRecForm({ ...recForm, statementDate: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Bank Statement Closing Balance (৳)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={recForm.statementClosingBalance}
                    onChange={(e) => setRecForm({ ...recForm, statementClosingBalance: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <Label>Reconciliation Notes</Label>
                <Textarea
                  rows={2}
                  placeholder="Optional bank statement reference or remarks..."
                  value={recForm.notes}
                  onChange={(e) => setRecForm({ ...recForm, notes: e.target.value })}
                />
              </div>

              <div className="flex gap-2">
                <Button variant="outline" onClick={() => handleSaveReconciliation(false)}>
                  Save Draft
                </Button>
                <Button onClick={() => handleSaveReconciliation(true)}>
                  Finalize Reconciliation
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Reconciliation History</CardTitle>
            </CardHeader>
            <CardContent>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Code</TableHead>
                      <TableHead>Account</TableHead>
                      <TableHead>Statement Date</TableHead>
                      <TableHead className="text-right">Statement Bal</TableHead>
                      <TableHead className="text-right">Book Bal</TableHead>
                      <TableHead className="text-right">Difference</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reconciliations.map((rec) => (
                      <TableRow key={rec._id}>
                        <TableCell className="font-mono text-xs">{rec.reconciliationCode}</TableCell>
                        <TableCell>{rec.accountCode} — {rec.accountName}</TableCell>
                        <TableCell>{new Date(rec.statementDate).toLocaleDateString()}</TableCell>
                        <TableCell className="text-right font-mono">{fmt(rec.statementClosingBalance)}</TableCell>
                        <TableCell className="text-right font-mono">{fmt(rec.bookBalance)}</TableCell>
                        <TableCell className="text-right font-mono">{fmt(rec.difference)}</TableCell>
                        <TableCell>
                          <Badge variant={rec.status === 'reconciled' ? 'default' : 'secondary'}>
                            {rec.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                    {reconciliations.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-muted-foreground py-6">
                          No reconciliations recorded yet.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
              {/* Mobile Cards */}
              <div className="block md:hidden space-y-3">
                {reconciliations.length === 0 ? (
                  <p className="text-center text-muted-foreground py-6 text-sm">No reconciliations recorded yet.</p>
                ) : (
                  reconciliations.map((rec) => (
                    <div key={rec._id} className="p-3.5 rounded-xl border border-border bg-card space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-primary truncate">{rec.reconciliationCode}</span>
                        <Badge variant={rec.status === 'reconciled' ? 'default' : 'secondary'} className="text-[10px] shrink-0">
                          {rec.status}
                        </Badge>
                      </div>
                      <p className="text-sm font-medium text-foreground">{rec.accountCode} — {rec.accountName}</p>
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border text-xs">
                        <div className="rounded-lg bg-muted/40 p-2">
                          <span className="text-muted-foreground block">Statement Bal</span>
                          <span className="font-mono font-medium text-foreground">{fmt(rec.statementClosingBalance)}</span>
                        </div>
                        <div className="rounded-lg bg-muted/40 p-2">
                          <span className="text-muted-foreground block">Book Bal</span>
                          <span className="font-mono font-medium text-foreground">{fmt(rec.bookBalance)}</span>
                        </div>
                        <div className="rounded-lg bg-muted/40 p-2">
                          <span className="text-muted-foreground block">Difference</span>
                          <span className="font-mono font-bold text-foreground">{fmt(rec.difference)}</span>
                        </div>
                        <div className="rounded-lg bg-muted/40 p-2">
                          <span className="text-muted-foreground block">Statement Date</span>
                          <span className="font-medium text-foreground">{new Date(rec.statementDate).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 6. FINANCIAL YEAR CLOSING */}
        <TabsContent value="closing" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Lock className="h-4 w-4 text-primary" /> Financial Year Closing &amp; Lock
              </CardTitle>
              <CardDescription className="hidden md:block">
                Closes all Revenue &amp; Expense accounts into Retained Earnings (3100) and permanently locks the fiscal year from further backdated journal entries.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                <div>
                  <Label>Fiscal Year to Close</Label>
                  <Input
                    type="number"
                    value={closingYear}
                    onChange={(e) => setClosingYear(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Closing Notes</Label>
                  <Input
                    placeholder="Annual audit sign-off remarks"
                    value={closingNotes}
                    onChange={(e) => setClosingNotes(e.target.value)}
                  />
                </div>
                <Button variant="destructive" onClick={handleCloseFiscalYear}>
                  <Lock className="h-4 w-4 mr-1" /> Close & Lock Fiscal Year
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Closed Financial Years</CardTitle>
            </CardHeader>
            <CardContent>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fiscal Year</TableHead>
                      <TableHead className="text-right">Total Revenue</TableHead>
                      <TableHead className="text-right">Total Expense</TableHead>
                      <TableHead className="text-right">Net Income</TableHead>
                      <TableHead>Closing Journal</TableHead>
                      <TableHead>Closed By</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {closedYears.map((fy) => (
                      <TableRow key={fy._id}>
                        <TableCell className="font-bold">FY {fy.fiscalYear}</TableCell>
                        <TableCell className="text-right font-mono">{fmt(fy.totalRevenue)}</TableCell>
                        <TableCell className="text-right font-mono">{fmt(fy.totalExpense)}</TableCell>
                        <TableCell className="text-right font-mono font-semibold">{fmt(fy.netIncome)}</TableCell>
                        <TableCell className="font-mono text-xs">{fy.closingJournalCode || 'N/A'}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{fy.closedByEmail}</TableCell>
                      </TableRow>
                    ))}
                    {closedYears.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground py-6">
                          No financial years have been closed yet.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
              {/* Mobile Cards */}
              <div className="block md:hidden space-y-3">
                {closedYears.length === 0 ? (
                  <p className="text-center text-muted-foreground py-6 text-sm">No financial years have been closed yet.</p>
                ) : (
                  closedYears.map((fy) => (
                    <div key={fy._id} className="p-3.5 rounded-xl border border-border bg-card space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-foreground">FY {fy.fiscalYear}</span>
                        <Badge variant="outline" className="font-mono text-[10px] shrink-0">{fy.closingJournalCode || 'N/A'}</Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border text-xs">
                        <div className="rounded-lg bg-muted/40 p-2">
                          <span className="text-muted-foreground block">Total Revenue</span>
                          <span className="font-mono font-medium text-foreground">{fmt(fy.totalRevenue)}</span>
                        </div>
                        <div className="rounded-lg bg-muted/40 p-2">
                          <span className="text-muted-foreground block">Total Expense</span>
                          <span className="font-mono font-medium text-foreground">{fmt(fy.totalExpense)}</span>
                        </div>
                        <div className="col-span-2 flex items-center justify-between rounded-lg bg-muted/40 px-2.5 py-2">
                          <span className="text-muted-foreground">Net Income</span>
                          <span className="font-mono font-bold text-primary">{fmt(fy.netIncome)}</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-muted-foreground truncate">Closed by: {fy.closedByEmail}</p>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
