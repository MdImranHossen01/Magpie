'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Scale, Lock, Check, X, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import Swal from 'sweetalert2';

export default function AdminProfitDistributionPage() {
  const { data: session } = useSession();
  const role = (session?.user as any)?.role;
  const isSuperEmail = session?.user?.email?.toLowerCase() === 'imranshuvo101@gmail.com';
  const canApprove = isSuperEmail || role === 'super_admin' || role === 'admin';
  const canCreate = canApprove || role === 'accountant';

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [distributions, setDistributions] = useState<any[]>([]);
  const [undistributedOrders, setUndistributedOrders] = useState<any[]>([]);

  const now = new Date();
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  const today = now.toISOString().slice(0, 10);

  const [form, setForm] = useState({
    periodLabel: now.toLocaleString('en-US', { month: 'long', year: 'numeric' }),
    fromDate: firstOfMonth,
    toDate: today,
    effectiveDate: today,
    includeOperatingExpenses: true,
    notes: '',
    autoApprove: true,
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/profit-distributions');
      const data = await res.json();
      if (res.ok && data.success) {
        setDistributions(data.distributions || []);
        setUndistributedOrders(data.undistributedOrders || []);
      }
    } catch {
      toast.error('Failed to load profit distributions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleDistribute = async () => {
    if (!form.periodLabel.trim() || !form.fromDate || !form.toDate) {
      toast.error('Period label and date range are required');
      return;
    }

    const confirm = await Swal.fire({
      title: 'Run Profit & Loss Distribution?',
      text: `Uses the Partner Sharing Ratio active on ${form.effectiveDate}. Historical distributions and locked orders will NEVER be altered.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Distribute Now',
    });
    if (!confirm.isConfirmed) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/profit-distributions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          autoApprove: canApprove ? form.autoApprove : false,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(
          data.distribution.approvalStatus === 'approved'
            ? 'Profit/Loss distributed & locked successfully!'
            : 'Profit/Loss distribution submitted for approval!'
        );
        fetchData();
      } else {
        toast.error(data.error || 'Distribution failed');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecision = async (dist: any, decision: 'approved' | 'rejected') => {
    const confirm = await Swal.fire({
      title: `${decision === 'approved' ? 'Approve & Lock' : 'Reject'} ${dist.distributionCode}?`,
      text: `Net ${dist.isLoss ? 'Loss' : 'Profit'}: ৳${Math.abs(dist.netProfitOrLoss).toLocaleString()} across ${dist.allocations?.length || 0} partners.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: decision === 'approved' ? 'Approve & Lock' : 'Reject',
    });
    if (!confirm.isConfirmed) return;

    try {
      const res = await fetch(`/api/admin/profit-distributions/${dist._id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(`Distribution ${decision}!`);
        fetchData();
      } else {
        toast.error(data.error || 'Approval failed');
      }
    } catch {
      toast.error('Network error');
    }
  };

  const pendingProfitPool = undistributedOrders.reduce((s, o) => s + (o.netProfit || 0), 0);

  return (
    <div className="flex-1 space-y-5 w-full min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight flex items-center gap-2">
            <Scale className="h-6 w-6 text-primary" />
            Profit & Loss Distribution
          </h2>
          <p className="text-xs md:text-sm text-muted-foreground">
            Distribute net business profit (or loss) among active partners using the Effective-Date sharing ratio snapshot.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={fetchData}>
          <RefreshCw className="h-4 w-4 mr-1" />
          Refresh
        </Button>
      </div>

      {/* Run New Distribution */}
      {canCreate && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Create Profit / Loss Distribution</CardTitle>
            <CardDescription>
              Currently {undistributedOrders.length} Delivered/Completed corporate orders are awaiting distribution (Est. Order Profit Pool: ৳{pendingProfitPool.toLocaleString()}).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="text-xs font-medium">Period Label *</label>
                <Input
                  value={form.periodLabel}
                  onChange={(e) => setForm({ ...form, periodLabel: e.target.value })}
                  placeholder="e.g. November 2026"
                />
              </div>
              <div>
                <label className="text-xs font-medium">Orders From *</label>
                <Input
                  type="date"
                  value={form.fromDate}
                  onChange={(e) => setForm({ ...form, fromDate: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs font-medium">Orders To *</label>
                <Input
                  type="date"
                  value={form.toDate}
                  onChange={(e) => setForm({ ...form, toDate: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs font-medium">Ratio Effective Date *</label>
                <Input
                  type="date"
                  value={form.effectiveDate}
                  onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.includeOperatingExpenses}
                    onChange={(e) => setForm({ ...form, includeOperatingExpenses: e.target.checked })}
                  />
                  Deduct general operating expenses in this date range
                </label>
                {canApprove && (
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.autoApprove}
                      onChange={(e) => setForm({ ...form, autoApprove: e.target.checked })}
                    />
                    Approve & lock immediately
                  </label>
                )}
              </div>
              <Button onClick={handleDistribute} disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                Calculate & Distribute
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Distribution History</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : distributions.length === 0 ? (
            <div className="text-center py-12 text-sm text-muted-foreground">
              No profit or loss distributions recorded yet.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Period / Code</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-right">Total Cost & Exp.</TableHead>
                  <TableHead className="text-right">Net Profit / Loss</TableHead>
                  <TableHead>Partner Allocations</TableHead>
                  <TableHead>Status</TableHead>
                  {canApprove && <TableHead className="text-right">Action</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {distributions.map((d) => (
                  <TableRow key={d._id}>
                    <TableCell className="text-xs">
                      <div className="font-semibold text-sm">{d.periodLabel}</div>
                      <div className="font-mono text-muted-foreground">{d.distributionCode}</div>
                      <div className="text-muted-foreground">
                        Effective: {new Date(d.effectiveDate).toLocaleDateString()}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">৳{(d.totalRevenue || 0).toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                      ৳{((d.totalOrderCost || 0) + (d.totalOperatingExpense || 0)).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right font-bold">
                      <span className={d.isLoss ? 'text-destructive' : 'text-primary'}>
                        {d.isLoss ? '-' : '+'}৳{Math.abs(d.netProfitOrLoss || 0).toLocaleString()}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {(d.allocations || []).map((a: any, idx: number) => (
                          <Badge key={idx} variant="secondary" className="text-xs">
                            {a.partnerName} ({a.sharePercent}%): ৳{Number(a.amount).toLocaleString()}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          d.approvalStatus === 'approved'
                            ? 'default'
                            : d.approvalStatus === 'rejected'
                            ? 'destructive'
                            : 'secondary'
                        }
                        className="capitalize text-xs"
                      >
                        {d.isLocked && <Lock className="h-3 w-3 mr-1" />}
                        {d.approvalStatus}
                      </Badge>
                    </TableCell>
                    {canApprove && (
                      <TableCell className="text-right">
                        {d.approvalStatus === 'pending' && !d.isLocked ? (
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              className="h-7 px-2 text-xs"
                              onClick={() => handleDecision(d, 'approved')}
                            >
                              <Check className="h-3.5 w-3.5 mr-1" />
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              className="h-7 px-2 text-xs"
                              onClick={() => handleDecision(d, 'rejected')}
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
          )}
        </CardContent>
      </Card>
    </div>
  );
}
