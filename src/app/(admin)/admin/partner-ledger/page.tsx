'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Landmark,
  Plus,
  Check,
  X,
  Lock,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import Swal from 'sweetalert2';

const TX_TYPES = [
  { value: 'initial_investment', label: 'Initial Investment (Capital In)' },
  { value: 'additional_investment', label: 'Additional Investment (Capital In)' },
  { value: 'capital_withdrawal', label: 'Capital Withdrawal (Capital Out)' },
  { value: 'capital_return', label: 'Capital Return (Capital Out)' },
  { value: 'profit_payout', label: 'Profit Payout / Withdrawal (Profit Out)' },
  { value: 'partner_loan_in', label: 'Partner Loan to Business (Loan In)' },
  { value: 'partner_loan_repayment', label: 'Partner Loan Repayment (Loan Out)' },
];

export default function AdminPartnerLedgerPage() {
  const { data: session } = useSession();
  const role = (session?.user as any)?.role;
  const isSuperEmail = session?.user?.email?.toLowerCase() === 'imranshuvo101@gmail.com';
  const canApprove = isSuperEmail || role === 'super_admin' || role === 'admin';
  const canCreate = canApprove || role === 'accountant';

  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [partners, setPartners] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [ledgerFilter, setLedgerFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    partnerId: '',
    transactionType: 'additional_investment',
    amount: '',
    effectiveDate: new Date().toISOString().slice(0, 10),
    ledgerAccountId: '',
    paymentMethod: 'Bank Transfer',
    description: '',
    autoApprove: true,
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [txRes, partnerRes] = await Promise.all([
        fetch(`/api/admin/partner-transactions?ledgerType=${ledgerFilter}&approvalStatus=${statusFilter}`),
        fetch('/api/admin/partners'),
      ]);
      const [txData, partnerData] = await Promise.all([txRes.json(), partnerRes.json()]);
      if (txRes.ok && txData.success) {
        setTransactions(txData.transactions || []);
        setAccounts(txData.accounts || []);
      }
      if (partnerRes.ok && partnerData.success) {
        setPartners(partnerData.partners || []);
      }
    } catch {
      toast.error('Failed to load partner ledgers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [ledgerFilter, statusFilter]);

  const handleCreate = async () => {
    if (!form.partnerId || !form.amount || Number(form.amount) <= 0 || !form.description.trim()) {
      toast.error('Partner, positive amount, and description are required');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/partner-transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          amount: Number(form.amount),
          autoApprove: canApprove ? form.autoApprove : false,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(
          data.transaction.approvalStatus === 'approved'
            ? 'Transaction recorded, approved & locked!'
            : 'Transaction submitted for Super Admin approval!'
        );
        setModalOpen(false);
        setForm({ ...form, amount: '', description: '' });
        fetchData();
      } else {
        toast.error(data.error || 'Failed to save transaction');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setSaving(false);
    }
  };

  const handleDecision = async (tx: any, decision: 'approved' | 'rejected') => {
    const resSwal = await Swal.fire({
      title: `${decision === 'approved' ? 'Approve' : 'Reject'} ${tx.transactionCode}?`,
      text: `${tx.partnerName} — ৳${tx.amount.toLocaleString()} (${tx.description}). Once finalized, this financial record is permanently locked.`,
      icon: decision === 'approved' ? 'question' : 'warning',
      input: decision === 'rejected' ? 'text' : undefined,
      inputPlaceholder: 'Rejection reason (optional)',
      showCancelButton: true,
      confirmButtonText: decision === 'approved' ? 'Approve & Lock' : 'Reject',
    });
    if (!resSwal.isConfirmed) return;

    try {
      const res = await fetch(`/api/admin/partner-transactions/${tx._id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision,
          rejectionReason: typeof resSwal.value === 'string' ? resSwal.value : undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(`Transaction ${decision}!`);
        fetchData();
      } else {
        toast.error(data.error || 'Action failed');
      }
    } catch {
      toast.error('Network error');
    }
  };

  return (
    <div className="flex-1 space-y-5 w-full min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight flex items-center gap-2">
            <Landmark className="h-6 w-6 text-primary" />
            Partner Capital, Loan & Withdrawal Ledgers
          </h2>
          <p className="text-xs md:text-sm text-muted-foreground">
            Strict ledger separation: Partner Capital & Loans are never counted as business profit. Approved entries are permanently locked.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={fetchData}>
            <RefreshCw className="h-4 w-4 mr-1" />
            Refresh
          </Button>
          {canCreate && (
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4 mr-1" />
              Record Entry
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'capital', 'profit', 'loan', 'withdrawal'] as const).map((t) => (
            <Button
              key={t}
              size="sm"
              variant={ledgerFilter === t ? 'default' : 'outline'}
              onClick={() => setLedgerFilter(t)}
              className="capitalize text-xs"
            >
              {t === 'all' ? 'All Ledgers' : `${t} Ledger`}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'pending', 'approved', 'rejected'] as const).map((s) => (
            <Button
              key={s}
              size="sm"
              variant={statusFilter === s ? 'secondary' : 'outline'}
              onClick={() => setStatusFilter(s)}
              className="capitalize text-xs"
            >
              {s}
            </Button>
          ))}
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : transactions.length === 0 ? (
            <div className="text-center py-12 text-sm text-muted-foreground px-4">
              No partner ledger entries found for the selected filter.
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date / Code</TableHead>
                      <TableHead>Partner</TableHead>
                      <TableHead>Ledger & Type</TableHead>
                      <TableHead>Description & Account</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Approval</TableHead>
                      {canApprove && <TableHead className="text-right">Action</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.map((tx) => (
                      <TableRow key={tx._id}>
                        <TableCell className="text-xs">
                          <div className="font-semibold">
                            {new Date(tx.effectiveDate).toLocaleDateString()}
                          </div>
                          <div className="text-muted-foreground font-mono">{tx.transactionCode}</div>
                        </TableCell>
                        <TableCell className="font-medium text-sm">{tx.partnerName}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="uppercase text-[10px] mr-1">
                            {tx.ledgerType}
                          </Badge>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {String(tx.transactionType).replace(/_/g, ' ')}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs max-w-[260px]">
                          <div>{tx.description}</div>
                          {tx.ledgerAccountName && (
                            <div className="text-muted-foreground">Account: {tx.ledgerAccountName}</div>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          <span className={tx.direction === 'in' ? 'text-primary' : 'text-destructive'}>
                            {tx.direction === 'in' ? '+' : '-'}৳{(tx.amount || 0).toLocaleString()}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              tx.approvalStatus === 'approved'
                                ? 'default'
                                : tx.approvalStatus === 'rejected'
                                  ? 'destructive'
                                  : 'secondary'
                            }
                            className="capitalize text-xs"
                          >
                            {tx.isLocked && <Lock className="h-3 w-3 mr-1" />}
                            {tx.approvalStatus}
                          </Badge>
                        </TableCell>
                        {canApprove && (
                          <TableCell className="text-right">
                            {tx.approvalStatus === 'pending' && !tx.isLocked ? (
                              <div className="flex justify-end gap-1">
                                <Button
                                  size="sm"
                                  variant="default"
                                  className="h-7 px-2 text-xs"
                                  onClick={() => handleDecision(tx, 'approved')}
                                >
                                  <Check className="h-3.5 w-3.5 mr-1" />
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  className="h-7 px-2 text-xs"
                                  onClick={() => handleDecision(tx, 'rejected')}
                                >
                                  <X className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">Locked</span>
                            )}
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden space-y-3 p-4">
                {transactions.map((tx) => (
                  <div
                    key={tx._id}
                    className="rounded-xl border border-border bg-card p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-foreground truncate">
                          {tx.partnerName}
                        </div>
                        <div className="font-mono text-xs text-muted-foreground truncate">
                          {tx.transactionCode}
                        </div>
                      </div>
                      <Badge
                        variant={
                          tx.approvalStatus === 'approved'
                            ? 'default'
                            : tx.approvalStatus === 'rejected'
                              ? 'destructive'
                              : 'secondary'
                        }
                        className="capitalize text-[11px] shrink-0"
                      >
                        {tx.isLocked && <Lock className="h-3 w-3 mr-1" />}
                        {tx.approvalStatus}
                      </Badge>
                    </div>

                    <p className="text-xs text-foreground">{tx.description}</p>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border text-xs">
                      <div className="rounded-lg bg-muted/40 p-2">
                        <span className="text-muted-foreground block">Amount</span>
                        <span
                          className={`font-mono font-semibold ${
                            tx.direction === 'in' ? 'text-primary' : 'text-destructive'
                          }`}
                        >
                          {tx.direction === 'in' ? '+' : '-'}৳{(tx.amount || 0).toLocaleString()}
                        </span>
                      </div>
                      <div className="rounded-lg bg-muted/40 p-2">
                        <span className="text-muted-foreground block">Effective Date</span>
                        <span className="font-medium text-foreground">
                          {new Date(tx.effectiveDate).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="rounded-lg bg-muted/40 p-2">
                        <span className="text-muted-foreground block">Ledger</span>
                        <Badge variant="outline" className="uppercase text-[10px] mt-0.5">
                          {tx.ledgerType}
                        </Badge>
                      </div>
                      <div className="rounded-lg bg-muted/40 p-2">
                        <span className="text-muted-foreground block">Type</span>
                        <span className="text-foreground capitalize line-clamp-2">
                          {String(tx.transactionType).replace(/_/g, ' ')}
                        </span>
                      </div>
                      {tx.ledgerAccountName && (
                        <div className="col-span-2 rounded-lg bg-muted/40 px-2.5 py-1.5 text-muted-foreground truncate">
                          Account: <span className="text-foreground font-medium">{tx.ledgerAccountName}</span>
                        </div>
                      )}
                    </div>

                    {canApprove && (
                      <div className="pt-2 border-t border-border">
                        {tx.approvalStatus === 'pending' && !tx.isLocked ? (
                          <div className="grid grid-cols-2 gap-2">
                            <Button
                              size="sm"
                              variant="default"
                              className="w-full h-8 text-xs"
                              onClick={() => handleDecision(tx, 'approved')}
                            >
                              <Check className="h-3.5 w-3.5 mr-1" />
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              className="w-full h-8 text-xs"
                              onClick={() => handleDecision(tx, 'rejected')}
                            >
                              <X className="h-3.5 w-3.5 mr-1" />
                              Reject
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>Record Status</span>
                            <span className="flex items-center gap-1 font-medium">
                              <Lock className="h-3 w-3" /> Locked
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* New Entry Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Record Partner Financial Entry</DialogTitle>
            <DialogDescription>
              Capital investments, returns, profit payouts, and partner loans are posted to separate ledgers.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label className="text-xs font-medium">Partner *</label>
              <select
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={form.partnerId}
                onChange={(e) => setForm({ ...form, partnerId: e.target.value })}
              >
                <option value="">Select Partner</option>
                {partners.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({p.partnerCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium">Transaction Type *</label>
              <select
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={form.transactionType}
                onChange={(e) => setForm({ ...form, transactionType: e.target.value })}
              >
                {TX_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium">Amount (৳) *</label>
                <Input
                  type="number"
                  min={1}
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Effective Date *</label>
                <Input
                  type="date"
                  value={form.effectiveDate}
                  onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-medium">Cash / Bank Account (Optional)</label>
              <select
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={form.ledgerAccountId}
                onChange={(e) => setForm({ ...form, ledgerAccountId: e.target.value })}
              >
                <option value="">-- Do not link Cash/Bank account --</option>
                {accounts.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.name} ({a.category || a.type}) — ৳{(a.currentBalance || 0).toLocaleString()}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium">Description / Reference *</label>
              <Input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="e.g. Initial capital deposit via City Bank"
              />
            </div>
            {canApprove && (
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={form.autoApprove}
                  onChange={(e) => setForm({ ...form, autoApprove: e.target.checked })}
                />
                Approve & lock immediately (Super Admin / Admin)
              </label>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Submit Entry
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
