'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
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
  Users,
  Plus,
  Percent,
  History,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Edit3,
  UserCheck,
  UserX,
  RefreshCw,
} from 'lucide-react';
import { ImageUpload } from '@/components/ui/image-upload';
import { toast } from 'sonner';
import Swal from 'sweetalert2';

export default function AdminPartnersPage() {
  const { data: session } = useSession();
  const role = (session?.user as any)?.role;
  const isSuperEmail = session?.user?.email?.toLowerCase() === 'imranshuvo101@gmail.com';
  const canEdit = isSuperEmail || role === 'super_admin' || role === 'admin';

  const [loading, setLoading] = useState(true);
  const [partners, setPartners] = useState<any[]>([]);
  const [shareHistory, setShareHistory] = useState<any[]>([]);
  const [totalProfitPercent, setTotalProfitPercent] = useState(0);
  const [totalLossPercent, setTotalLossPercent] = useState(0);

  // Add / Edit Partner modal
  const [partnerModalOpen, setPartnerModalOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<any>(null);
  const [savingPartner, setSavingPartner] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    designation: 'Partner',
    image: '',
    address: '',
    nidNumber: '',
    joinedDate: new Date().toISOString().slice(0, 10),
    notes: '',
    createLogin: true,
    password: '',
  });

  // Share Ratio modal
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [savingShares, setSavingShares] = useState(false);
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().slice(0, 10));
  const [shareReason, setShareReason] = useState('');
  const [shareDrafts, setShareDrafts] = useState<
    { partnerId: string; partnerName: string; profitSharePercent: string; lossSharePercent: string }[]
  >([]);

  const fetchPartners = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/partners');
      const data = await res.json();
      if (res.ok && data.success) {
        setPartners(data.partners || []);
        setShareHistory(data.shareHistory || []);
        setTotalProfitPercent(data.totalProfitPercent || 0);
        setTotalLossPercent(data.totalLossPercent || 0);
      } else {
        toast.error(data.error || 'Failed to load partners');
      }
    } catch {
      toast.error('Network error loading partners');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPartners();
  }, []);

  const openAddModal = () => {
    setEditingPartner(null);
    setForm({
      name: '',
      email: '',
      phone: '',
      designation: 'Partner',
      image: '',
      address: '',
      nidNumber: '',
      joinedDate: new Date().toISOString().slice(0, 10),
      notes: '',
      createLogin: true,
      password: '',
    });
    setPartnerModalOpen(true);
  };

  const openEditModal = (p: any) => {
    setEditingPartner(p);
    setForm({
      name: p.name || '',
      email: p.email || '',
      phone: p.phone || '',
      designation: p.designation || 'Partner',
      image: p.image || '',
      address: p.address || '',
      nidNumber: p.nidNumber || '',
      joinedDate: p.joinedDate ? new Date(p.joinedDate).toISOString().slice(0, 10) : '',
      notes: p.notes || '',
      createLogin: false,
      password: '',
    });
    setPartnerModalOpen(true);
  };

  const handleSavePartner = async () => {
    if (!form.name.trim() || (!editingPartner && !form.email.trim())) {
      toast.error('Partner name and email are required');
      return;
    }
    setSavingPartner(true);
    try {
      const res = await fetch('/api/admin/partners', {
        method: editingPartner ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          editingPartner
            ? {
                partnerId: editingPartner._id,
                name: form.name,
                phone: form.phone,
                designation: form.designation,
                image: form.image,
                address: form.address,
                nidNumber: form.nidNumber,
                notes: form.notes,
                resetPassword: form.password || undefined,
              }
            : form
        ),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(editingPartner ? 'Partner updated!' : 'Partner added successfully!');
        setPartnerModalOpen(false);
        fetchPartners();
      } else {
        toast.error(data.error || 'Failed to save partner');
      }
    } catch {
      toast.error('Network error saving partner');
    } finally {
      setSavingPartner(false);
    }
  };

  const handleToggleStatus = async (partner: any) => {
    const nextStatus = partner.status === 'active' ? 'inactive' : 'active';
    const result = await Swal.fire({
      title: `${nextStatus === 'inactive' ? 'Deactivate' : 'Activate'} ${partner.name}?`,
      text:
        nextStatus === 'inactive'
          ? 'Historical financial records remain intact. Remember to update active partner profit sharing ratios to 100%.'
          : 'This partner will become active again and eligible for profit sharing.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Confirm',
    });
    if (!result.isConfirmed) return;

    try {
      const res = await fetch('/api/admin/partners', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ partnerId: partner._id, status: nextStatus }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(`Partner marked as ${nextStatus}`);
        fetchPartners();
      } else {
        toast.error(data.error || 'Failed to update status');
      }
    } catch {
      toast.error('Network error');
    }
  };

  const openShareModal = () => {
    const active = partners.filter((p) => p.status === 'active');
    if (active.length === 0) {
      toast.error('Please add at least one active partner first');
      return;
    }
    setEffectiveDate(new Date().toISOString().slice(0, 10));
    setShareReason('');
    setShareDrafts(
      active.map((p) => ({
        partnerId: p._id,
        partnerName: p.name,
        profitSharePercent: String(p.profitSharePercent ?? 0),
        lossSharePercent: String(p.lossSharePercent ?? p.profitSharePercent ?? 0),
      }))
    );
    setShareModalOpen(true);
  };

  const draftProfitSum = shareDrafts.reduce((s, d) => s + (Number(d.profitSharePercent) || 0), 0);
  const draftLossSum = shareDrafts.reduce((s, d) => s + (Number(d.lossSharePercent) || 0), 0);

  const handleSaveShares = async () => {
    if (Math.abs(draftProfitSum - 100) > 0.01 || Math.abs(draftLossSum - 100) > 0.01) {
      toast.error('Both Profit Share % and Loss Share % must equal exactly 100%');
      return;
    }

    const confirm = await Swal.fire({
      title: 'Save New Sharing Ratio?',
      text: `Effective from ${effectiveDate}. Past profit distributions will NOT be changed.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Save Ratio Snapshot',
    });
    if (!confirm.isConfirmed) return;

    setSavingShares(true);
    try {
      const res = await fetch('/api/admin/partners/shares', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          effectiveDate,
          reason: shareReason || 'Updated partner profit & loss sharing ratio',
          shares: shareDrafts.map((d) => ({
            partnerId: d.partnerId,
            profitSharePercent: Number(d.profitSharePercent),
            lossSharePercent: Number(d.lossSharePercent),
          })),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success('Partner profit/loss sharing ratio updated & locked in history!');
        setShareModalOpen(false);
        fetchPartners();
      } else {
        toast.error(data.error || 'Failed to update ratios');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setSavingShares(false);
    }
  };

  const totalCapital = partners.reduce((s, p) => s + (p.capitalBalance || 0), 0);
  const totalProfitEarned = partners.reduce((s, p) => s + (p.totalProfitEarned || 0), 0);
  const totalProfitDue = partners.reduce(
    (s, p) => s + ((p.totalProfitEarned || 0) - (p.totalLossAllocated || 0) - (p.totalProfitPaid || 0)),
    0
  );

  return (
    <div className="flex-1 space-y-5 w-full min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" />
            Dynamic Partner Management
          </h2>
          <p className="text-xs md:text-sm text-muted-foreground">
            Manage unlimited partners, individual Capital/Profit/Withdrawal accounts, and Effective-Date 100% Profit & Loss Sharing Ratios
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button size="sm" variant="outline" onClick={fetchPartners}>
            <RefreshCw className="h-4 w-4 mr-1" />
            Refresh
          </Button>
          {canEdit && (
            <>
              <Button size="sm" variant="secondary" onClick={openShareModal}>
                <Percent className="h-4 w-4 mr-1" />
                Set Profit/Loss Shares
              </Button>
              <Button size="sm" onClick={openAddModal}>
                <Plus className="h-4 w-4 mr-1" />
                Add Partner
              </Button>
            </>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Partners</CardDescription>
            <CardTitle className="text-2xl">
              {partners.filter((p) => p.status === 'active').length}{' '}
              <span className="text-sm font-normal text-muted-foreground">/ {partners.length} total</span>
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Partner Capital</CardDescription>
            <CardTitle className="text-2xl">৳{totalCapital.toLocaleString()}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Profit Distributed</CardDescription>
            <CardTitle className="text-2xl">৳{totalProfitEarned.toLocaleString()}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Due Profit Payable</CardDescription>
            <CardTitle className="text-2xl">৳{totalProfitDue.toLocaleString()}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* 100% Ratio Health Alert */}
      {partners.filter((p) => p.status === 'active').length > 0 &&
        (Math.abs(totalProfitPercent - 100) > 0.01 || Math.abs(totalLossPercent - 100) > 0.01) && (
          <Card className="border-destructive/50 bg-destructive/5">
            <CardContent className="py-3 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 text-sm text-destructive font-medium">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Active partner shares currently sum to Profit: {totalProfitPercent}% / Loss: {totalLossPercent}% — must equal 100% before distributing profit.
              </div>
              {canEdit && (
                <Button size="sm" variant="destructive" onClick={openShareModal}>
                  Fix Ratios Now
                </Button>
              )}
            </CardContent>
          </Card>
        )}

      {/* Partners Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Partner Accounts</CardTitle>
          <CardDescription>
            Capital, Profit, Loan, and Withdrawals are tracked in strictly separate ledgers per partner.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : partners.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm px-4">
              No partners added yet. Click &ldquo;Add Partner&rdquo; to register your partners dynamically.
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Partner</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Profit / Loss %</TableHead>
                      <TableHead className="text-right">Capital Balance</TableHead>
                      <TableHead className="text-right">Profit Earned</TableHead>
                      <TableHead className="text-right">Profit Paid</TableHead>
                      <TableHead className="text-right">Due Profit</TableHead>
                      <TableHead className="text-right">Loan Balance</TableHead>
                      {canEdit && <TableHead className="text-right">Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {partners.map((p) => {
                      const dueProfit =
                        (p.totalProfitEarned || 0) - (p.totalLossAllocated || 0) - (p.totalProfitPaid || 0);
                      return (
                        <TableRow key={p._id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              {p.image ? (
                                <img
                                  src={p.image}
                                  alt={p.name}
                                  className="h-9 w-9 rounded-full object-cover border border-border shrink-0"
                                />
                              ) : (
                                <div className="h-9 w-9 rounded-full bg-primary/10 text-primary font-semibold text-xs flex items-center justify-center border border-border shrink-0">
                                  {(p.name || 'P')
                                    .split(' ')
                                    .map((n: string) => n[0])
                                    .slice(0, 2)
                                    .join('')
                                    .toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="font-semibold text-sm">{p.name}</div>
                                <div className="text-xs text-muted-foreground">
                                  {p.partnerCode} • {p.email}
                                </div>
                                {p.phone && <div className="text-xs text-muted-foreground">{p.phone}</div>}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={p.status === 'active' ? 'default' : 'secondary'}>
                              {p.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs">
                            <div>Profit: {p.profitSharePercent || 0}%</div>
                            <div className="text-muted-foreground">Loss: {p.lossSharePercent || 0}%</div>
                          </TableCell>
                          <TableCell className="text-right font-semibold">
                            ৳{(p.capitalBalance || 0).toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right">
                            ৳{(p.totalProfitEarned || 0).toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right">
                            ৳{(p.totalProfitPaid || 0).toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right font-semibold text-primary">
                            ৳{dueProfit.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right">
                            ৳{(p.loanBalance || 0).toLocaleString()}
                          </TableCell>
                          {canEdit && (
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                <Link href={`/admin/partners/${p._id}/statement`}>
                                  <Button size="sm" variant="outline" className="h-8 text-xs">
                                    Statement
                                  </Button>
                                </Link>
                                <Button size="icon" variant="ghost" onClick={() => openEditModal(p)} title="Edit">
                                  <Edit3 className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => handleToggleStatus(p)}
                                  title={p.status === 'active' ? 'Deactivate' : 'Activate'}
                                >
                                  {p.status === 'active' ? (
                                    <UserX className="h-4 w-4 text-destructive" />
                                  ) : (
                                    <UserCheck className="h-4 w-4 text-primary" />
                                  )}
                                </Button>
                              </div>
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden space-y-3 p-4">
                {partners.map((p) => {
                  const dueProfit =
                    (p.totalProfitEarned || 0) - (p.totalLossAllocated || 0) - (p.totalProfitPaid || 0);
                  return (
                    <div
                      key={p._id}
                      className="rounded-xl border border-border bg-card p-3.5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {p.image ? (
                            <img
                              src={p.image}
                              alt={p.name}
                              className="h-9 w-9 rounded-full object-cover border border-border shrink-0"
                            />
                          ) : (
                            <div className="h-9 w-9 rounded-full bg-primary/10 text-primary font-semibold text-xs flex items-center justify-center border border-border shrink-0">
                              {(p.name || 'P')
                                .split(' ')
                                .map((n: string) => n[0])
                                .slice(0, 2)
                                .join('')
                                .toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-sm text-foreground truncate">{p.name}</div>
                            <div className="text-xs text-muted-foreground font-mono truncate">
                              {p.partnerCode}
                            </div>
                            <div className="text-xs text-muted-foreground truncate">{p.email}</div>
                            {p.phone && (
                              <div className="text-xs text-muted-foreground truncate">{p.phone}</div>
                            )}
                          </div>
                        </div>
                        <Badge
                          variant={p.status === 'active' ? 'default' : 'secondary'}
                          className="shrink-0 capitalize text-[11px]"
                        >
                          {p.status}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-border text-xs">
                        <div className="rounded-lg bg-muted/40 p-2">
                          <span className="text-muted-foreground block">Profit / Loss %</span>
                          <span className="font-mono font-semibold text-foreground">
                            {p.profitSharePercent || 0}% / {p.lossSharePercent || 0}%
                          </span>
                        </div>
                        <div className="rounded-lg bg-muted/40 p-2">
                          <span className="text-muted-foreground block">Capital Balance</span>
                          <span className="font-mono font-semibold text-foreground">
                            ৳{(p.capitalBalance || 0).toLocaleString()}
                          </span>
                        </div>
                        <div className="rounded-lg bg-muted/40 p-2">
                          <span className="text-muted-foreground block">Profit Earned</span>
                          <span className="font-mono font-medium text-foreground">
                            ৳{(p.totalProfitEarned || 0).toLocaleString()}
                          </span>
                        </div>
                        <div className="rounded-lg bg-muted/40 p-2">
                          <span className="text-muted-foreground block">Profit Paid</span>
                          <span className="font-mono font-medium text-foreground">
                            ৳{(p.totalProfitPaid || 0).toLocaleString()}
                          </span>
                        </div>
                        <div className="rounded-lg bg-muted/40 p-2">
                          <span className="text-muted-foreground block">Due Profit</span>
                          <span className="font-mono font-semibold text-primary">
                            ৳{dueProfit.toLocaleString()}
                          </span>
                        </div>
                        <div className="rounded-lg bg-muted/40 p-2">
                          <span className="text-muted-foreground block">Loan Balance</span>
                          <span className="font-mono font-medium text-foreground">
                            ৳{(p.loanBalance || 0).toLocaleString()}
                          </span>
                        </div>
                      </div>

                      {canEdit && (
                        <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-border">
                          <Link href={`/admin/partners/${p._id}/statement`} className="flex-1 min-w-[110px]">
                            <Button size="sm" variant="outline" className="w-full h-8 text-xs">
                              Statement
                            </Button>
                          </Link>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs flex-1 min-w-[80px]"
                            onClick={() => openEditModal(p)}
                          >
                            <Edit3 className="h-3.5 w-3.5 mr-1" />
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant={p.status === 'active' ? 'outline' : 'secondary'}
                            className="h-8 text-xs flex-1 min-w-[100px]"
                            onClick={() => handleToggleStatus(p)}
                          >
                            {p.status === 'active' ? (
                              <>
                                <UserX className="h-3.5 w-3.5 mr-1 text-destructive" />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5 mr-1 text-primary" />
                                Activate
                              </>
                            )}
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Immutable Ratio History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <History className="h-4 w-4 text-primary" />
            Profit & Loss Sharing Ratio History (Immutable)
          </CardTitle>
          <CardDescription>
            Every ratio change is locked with its Effective Date so historical distributions remain untouched.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {shareHistory.length === 0 ? (
            <p className="text-sm text-muted-foreground">No ratio history recorded yet.</p>
          ) : (
            shareHistory.map((h) => (
              <div key={h._id} className="border border-border rounded-lg p-3 space-y-2 bg-muted/20">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="text-sm font-semibold">
                    Effective Date: {new Date(h.effectiveDate).toLocaleDateString()}
                  </div>
                  <Badge variant="outline">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Locked Snapshot
                  </Badge>
                </div>
                {h.reason && <p className="text-xs text-muted-foreground">{h.reason}</p>}
                <div className="flex flex-wrap gap-2">
                  {(h.shares || []).map((s: any, idx: number) => (
                    <Badge key={idx} variant="secondary" className="text-xs">
                      {s.partnerName}: Profit {s.profitSharePercent}% / Loss {s.lossSharePercent}%
                    </Badge>
                  ))}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Add/Edit Partner Dialog */}
      <Dialog open={partnerModalOpen} onOpenChange={setPartnerModalOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingPartner ? 'Edit Partner Profile' : 'Add New Partner'}</DialogTitle>
            <DialogDescription>
              Add any number of partners dynamically without affecting past financial records.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-2">
            <div className="sm:col-span-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium">Partner Photo (Optional)</label>
                <span className="text-[11px] text-muted-foreground">Recommended: 1:1 (400×400px)</span>
              </div>
              <ImageUpload
                value={form.image}
                onUpload={(url: string) => setForm({ ...form, image: url || '' })}
                folder="partners"
              />
            </div>
            <div>
              <label className="text-xs font-medium">Full Name *</label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Partner full name"
              />
            </div>
            <div>
              <label className="text-xs font-medium">Email *</label>
              <Input
                type="email"
                disabled={Boolean(editingPartner)}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="partner@magpie.com"
              />
            </div>
            <div>
              <label className="text-xs font-medium">Phone</label>
              <Input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="01XXXXXXXXX"
              />
            </div>
            <div>
              <label className="text-xs font-medium">Designation</label>
              <Input
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                placeholder="Managing Partner / Partner"
              />
            </div>
            <div>
              <label className="text-xs font-medium">NID Number</label>
              <Input
                value={form.nidNumber}
                onChange={(e) => setForm({ ...form, nidNumber: e.target.value })}
                placeholder="National ID"
              />
            </div>
            <div>
              <label className="text-xs font-medium">Joined Date</label>
              <Input
                type="date"
                value={form.joinedDate}
                onChange={(e) => setForm({ ...form, joinedDate: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-medium">Address</label>
              <Input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Office or residential address"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-medium">
                {editingPartner ? 'Reset Login Password (Optional)' : 'Partner Login Password *'}
              </label>
              <Input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={editingPartner ? 'Leave blank to keep current password' : 'Minimum 6 characters'}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPartnerModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSavePartner} disabled={savingPartner}>
              {savingPartner && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Save Partner
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Update Profit/Loss Share Ratios Dialog */}
      <Dialog open={shareModalOpen} onOpenChange={setShareModalOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Set Partner Profit & Loss Sharing Ratios</DialogTitle>
            <DialogDescription>
              All active partners&apos; Profit % and Loss % must each sum to exactly 100%.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium">Effective Date *</label>
                <Input
                  type="date"
                  value={effectiveDate}
                  onChange={(e) => setEffectiveDate(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-medium">Reason / Note</label>
                <Input
                  value={shareReason}
                  onChange={(e) => setShareReason(e.target.value)}
                  placeholder="e.g. Initial agreement / New partner joined"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-12 text-xs font-semibold text-muted-foreground px-1">
                <div className="col-span-6">Partner</div>
                <div className="col-span-3">Profit %</div>
                <div className="col-span-3">Loss %</div>
              </div>
              {shareDrafts.map((d, idx) => (
                <div key={d.partnerId} className="grid grid-cols-12 items-center gap-2">
                  <div className="col-span-6 text-sm font-medium truncate">{d.partnerName}</div>
                  <div className="col-span-3">
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={d.profitSharePercent}
                      onChange={(e) => {
                        const copy = [...shareDrafts];
                        copy[idx].profitSharePercent = e.target.value;
                        setShareDrafts(copy);
                      }}
                    />
                  </div>
                  <div className="col-span-3">
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step="0.01"
                      value={d.lossSharePercent}
                      onChange={(e) => {
                        const copy = [...shareDrafts];
                        copy[idx].lossSharePercent = e.target.value;
                        setShareDrafts(copy);
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between text-sm font-semibold border-t border-border pt-3">
              <span>Total Validation:</span>
              <div className="flex gap-4">
                <span className={Math.abs(draftProfitSum - 100) <= 0.01 ? 'text-primary' : 'text-destructive'}>
                  Profit: {draftProfitSum.toFixed(2)}%
                </span>
                <span className={Math.abs(draftLossSum - 100) <= 0.01 ? 'text-primary' : 'text-destructive'}>
                  Loss: {draftLossSum.toFixed(2)}%
                </span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShareModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSaveShares}
              disabled={
                savingShares ||
                Math.abs(draftProfitSum - 100) > 0.01 ||
                Math.abs(draftLossSum - 100) > 0.01
              }
            >
              {savingShares && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Save & Lock Ratios
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
