'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  FileText,
  Receipt,
  Truck,
  Paperclip,
  CheckCircle2,
  XCircle,
  Plus,
  Clock,
  Ban,
} from 'lucide-react';
import { toast } from 'sonner';
import Swal from 'sweetalert2';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  generateCorporateInvoicePdf,
  generateDeliveryChallanPdf,
  generateMoneyReceiptPdf,
} from '@/lib/corporateOrderPdf';

const fmt = (n: number) =>
  `৳${Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function CorporateOrderDetailPage() {
  const params = useParams();
  const orderId = String(params?.id || '');
  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<any>(null);

  const [costForm, setCostForm] = useState({
    category: 'Printing',
    description: '',
    estimatedAmount: '',
    actualAmount: '',
  });

  const [payForm, setPayForm] = useState({
    amount: '',
    method: 'Bank',
    type: 'partial',
    reference: '',
    note: '',
  });

  const [delForm, setDelForm] = useState({
    productName: '',
    quantityDelivered: '1',
    courierOrVehicle: '',
    receiverName: '',
    notes: '',
  });

  const [attForm, setAttForm] = useState({
    name: '',
    url: '',
    type: 'design',
  });

  const loadOrder = useCallback(async () => {
    if (!orderId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/corporate-orders/${orderId}`);
      const data = await res.json();
      if (data.success) {
        setOrder(data.order);
        if (data.order?.items?.length > 0 && !delForm.productName) {
          setDelForm((p) => ({ ...p, productName: data.order.items[0].productName }));
        }
      } else {
        toast.error(data.error || 'Order not found');
      }
    } catch {
      toast.error('Failed to load corporate order');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const runAction = async (payload: any, successMsg: string) => {
    try {
      const res = await fetch(`/api/admin/corporate-orders/${orderId}/actions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed');
      toast.success(successMsg);
      setOrder(data.order);
      return true;
    } catch (err: any) {
      toast.error(err.message);
      return false;
    }
  };

  const handleCancelAndRefund = async () => {
    const result = await Swal.fire({
      title: `Cancel Order ${order?.orderCode}?`,
      html: `
        <input id="swal-reason" class="swal2-input" placeholder="Mandatory cancellation reason" />
        <input id="swal-refund" type="number" class="swal2-input" placeholder="Refund amount (৳, optional)" value="${order?.customerPaid || 0}" />
      `,
      showCancelButton: true,
      confirmButtonText: 'Confirm Cancel & Refund',
      preConfirm: () => {
        const reason = (document.getElementById('swal-reason') as HTMLInputElement)?.value;
        const refundAmount = (document.getElementById('swal-refund') as HTMLInputElement)?.value;
        if (!reason?.trim()) {
          Swal.showValidationMessage('Cancellation reason is required');
          return false;
        }
        return { reason: reason.trim(), refundAmount: Number(refundAmount) || 0 };
      },
    });

    if (!result.isConfirmed || !result.value) return;
    await runAction(
      { action: 'cancel_and_refund', ...result.value },
      'Order cancelled and refund processed'
    );
  };

  if (loading) return <div className="p-8 text-center text-sm text-muted-foreground">Loading Corporate Order...</div>;
  if (!order) return <div className="p-8 text-center text-sm text-destructive">Corporate order not found.</div>;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/corporate-orders">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-1" /> Back
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              {order.orderCode}
              <Badge>{order.status}</Badge>
            </h1>
            <p className="text-xs text-muted-foreground">
              {order.companyName ? `${order.companyName} — ` : ''}
              {order.customerName} ({order.customerPhone})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => generateCorporateInvoicePdf(order)}>
            <FileText className="h-4 w-4 mr-1" /> Invoice PDF
          </Button>
          <Button variant="outline" size="sm" onClick={() => generateMoneyReceiptPdf(order)}>
            <Receipt className="h-4 w-4 mr-1" /> Money Receipt PDF
          </Button>
          <Button variant="outline" size="sm" onClick={() => generateDeliveryChallanPdf(order)}>
            <Truck className="h-4 w-4 mr-1" /> Delivery Challan PDF
          </Button>
          {order.status !== 'Cancelled' && !order.isLocked && (
            <Button variant="destructive" size="sm" onClick={handleCancelAndRefund}>
              <Ban className="h-4 w-4 mr-1" /> Cancel & Refund
            </Button>
          )}
        </div>
      </div>

      {/* Estimated vs Actual Cost & Financial KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card>
          <CardHeader className="p-3">
            <CardDescription className="text-xs">Total Sales</CardDescription>
            <CardTitle className="text-base font-mono">{fmt(order.totalSales)}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-3">
            <CardDescription className="text-xs">Estimated Cost</CardDescription>
            <CardTitle className="text-base font-mono">{fmt(order.estimatedTotalCost || order.totalCost)}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-3">
            <CardDescription className="text-xs">Actual Cost (Approved)</CardDescription>
            <CardTitle className="text-base font-mono">{fmt(order.totalCost)}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-3">
            <CardDescription className="text-xs">Cost Variance</CardDescription>
            <CardTitle className="text-base font-mono">{fmt(order.costVariance || 0)}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-3">
            <CardDescription className="text-xs">Customer Paid / Due</CardDescription>
            <CardTitle className="text-sm font-mono">
              {fmt(order.customerPaid)} / {fmt(order.customerDue)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Tabs defaultValue="costs" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="costs">Cost Entries & 2nd Approval ({order.costEntries?.length || 0})</TabsTrigger>
          <TabsTrigger value="payments">Payments & Receipts ({order.payments?.length || 0})</TabsTrigger>
          <TabsTrigger value="deliveries">Partial Deliveries & Challans ({order.deliveries?.length || 0})</TabsTrigger>
          <TabsTrigger value="attachments">Designs & Attachments ({order.attachments?.length || 0})</TabsTrigger>
          <TabsTrigger value="history">Complete History ({order.history?.length || 0})</TabsTrigger>
        </TabsList>

        {/* COST ENTRIES + 2ND APPROVAL */}
        <TabsContent value="costs" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Add Order Cost Entry (Requires 1st & 2nd Approval)</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
              <div>
                <Label>Category</Label>
                <Select value={costForm.category} onValueChange={(v) => setCostForm({ ...costForm, category: v || 'Printing' })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {['Design', 'Printing', 'Packaging', 'Transport', 'Raw Material', 'VAT/Tax', 'Other'].map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Description</Label>
                <Input
                  placeholder="e.g. UV Logo Printing"
                  value={costForm.description}
                  onChange={(e) => setCostForm({ ...costForm, description: e.target.value })}
                />
              </div>
              <div>
                <Label>Estimated Cost (৳)</Label>
                <Input
                  type="number"
                  value={costForm.estimatedAmount}
                  onChange={(e) => setCostForm({ ...costForm, estimatedAmount: e.target.value })}
                />
              </div>
              <div>
                <Label>Actual Cost (৳)</Label>
                <Input
                  type="number"
                  value={costForm.actualAmount}
                  onChange={(e) => setCostForm({ ...costForm, actualAmount: e.target.value })}
                />
              </div>
              <Button
                onClick={async () => {
                  const ok = await runAction(
                    {
                      action: 'add_cost_entry',
                      ...costForm,
                      estimatedAmount: Number(costForm.estimatedAmount) || 0,
                      actualAmount: Number(costForm.actualAmount) || 0,
                    },
                    'Cost entry added (Pending 2-level approval)'
                  );
                  if (ok) setCostForm({ category: 'Printing', description: '', estimatedAmount: '', actualAmount: '' });
                }}
              >
                <Plus className="h-4 w-4 mr-1" /> Add Cost
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4">
              {/* Mobile Card View */}
              <div className="md:hidden space-y-3">
                {(!order.costEntries || order.costEntries.length === 0) ? (
                  <div className="text-center text-sm text-muted-foreground py-6">
                    No individual cost entries added yet.
                  </div>
                ) : (
                  (order.costEntries || []).map((c: any) => (
                    <div key={c._id} className="rounded-xl border border-border bg-card p-3.5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-foreground">{c.category}</div>
                          {c.description && (
                            <div className="text-xs text-muted-foreground break-words mt-0.5">{c.description}</div>
                          )}
                        </div>
                        <Badge
                          variant={c.secondApprovalStatus === 'approved' ? 'default' : 'secondary'}
                          className="shrink-0 capitalize text-[11px]"
                        >
                          {c.secondApprovalStatus === 'approved' ? 'Approved' : c.firstApprovalStatus}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/40 p-2.5 text-xs">
                        <div>
                          <div className="text-muted-foreground">Estimated</div>
                          <div className="font-mono font-medium text-foreground mt-0.5">{fmt(c.estimatedAmount)}</div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Actual</div>
                          <div className="font-mono font-semibold text-foreground mt-0.5">{fmt(c.actualAmount)}</div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">1st Approval</div>
                          <div className="mt-1">
                            <Badge variant={c.firstApprovalStatus === 'approved' ? 'default' : c.firstApprovalStatus === 'rejected' ? 'destructive' : 'secondary'} className="text-[11px]">
                              {c.firstApprovalStatus}
                            </Badge>
                          </div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">2nd Approval</div>
                          <div className="mt-1">
                            <Badge variant={c.secondApprovalStatus === 'approved' ? 'default' : 'secondary'} className="text-[11px]">
                              {c.secondApprovalStatus}
                            </Badge>
                          </div>
                        </div>
                      </div>

                      {c.firstApprovalStatus === 'pending' && (
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1"
                            onClick={() =>
                              runAction(
                                { action: 'approve_cost_entry', entryId: c._id, level: 1, decision: 'approved' },
                                '1st Approval granted'
                              )
                            }
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-destructive"
                            onClick={() =>
                              runAction(
                                { action: 'approve_cost_entry', entryId: c._id, level: 1, decision: 'rejected' },
                                'Cost entry rejected'
                              )
                            }
                          >
                            <XCircle className="h-3.5 w-3.5 mr-1" /> Reject
                          </Button>
                        </div>
                      )}

                      {c.firstApprovalStatus === 'approved' && c.secondApprovalStatus === 'pending' && (
                        <Button
                          size="sm"
                          className="w-full"
                          onClick={() =>
                            runAction(
                              { action: 'approve_cost_entry', entryId: c._id, level: 2, decision: 'approved' },
                              '2nd Approval granted & Journal posted'
                            )
                          }
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> 2nd Approve
                        </Button>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category & Description</TableHead>
                      <TableHead className="text-right">Estimated</TableHead>
                      <TableHead className="text-right">Actual</TableHead>
                      <TableHead>1st Approval</TableHead>
                      <TableHead>2nd Approval</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(order.costEntries || []).map((c: any) => (
                      <TableRow key={c._id}>
                        <TableCell>
                          <div className="font-medium">{c.category}</div>
                          <div className="text-xs text-muted-foreground">{c.description}</div>
                        </TableCell>
                        <TableCell className="text-right font-mono">{fmt(c.estimatedAmount)}</TableCell>
                        <TableCell className="text-right font-mono font-semibold">{fmt(c.actualAmount)}</TableCell>
                        <TableCell>
                          {c.firstApprovalStatus === 'pending' ? (
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  runAction(
                                    { action: 'approve_cost_entry', entryId: c._id, level: 1, decision: 'approved' },
                                    '1st Approval granted'
                                  )
                                }
                              >
                                <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  runAction(
                                    { action: 'approve_cost_entry', entryId: c._id, level: 1, decision: 'rejected' },
                                    'Cost entry rejected'
                                  )
                                }
                              >
                                <XCircle className="h-3.5 w-3.5 text-destructive" />
                              </Button>
                            </div>
                          ) : (
                            <Badge variant={c.firstApprovalStatus === 'approved' ? 'default' : 'destructive'}>
                              {c.firstApprovalStatus}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {c.firstApprovalStatus === 'approved' && c.secondApprovalStatus === 'pending' ? (
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                onClick={() =>
                                  runAction(
                                    { action: 'approve_cost_entry', entryId: c._id, level: 2, decision: 'approved' },
                                    '2nd Approval granted & Journal posted'
                                  )
                                }
                              >
                                <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> 2nd Approve
                              </Button>
                            </div>
                          ) : (
                            <Badge variant={c.secondApprovalStatus === 'approved' ? 'default' : 'secondary'}>
                              {c.secondApprovalStatus}
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                    {(!order.costEntries || order.costEntries.length === 0) && (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground py-6">
                          No individual cost entries added yet.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* PARTIAL / MULTIPLE PAYMENTS */}
        <TabsContent value="payments" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Record Partial / Advance / Final Payment</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
              <div>
                <Label>Amount (৳)</Label>
                <Input
                  type="number"
                  value={payForm.amount}
                  onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                />
              </div>
              <div>
                <Label>Type</Label>
                <Select value={payForm.type} onValueChange={(v) => setPayForm({ ...payForm, type: v || 'partial' })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="advance">Advance</SelectItem>
                    <SelectItem value="partial">Partial Payment</SelectItem>
                    <SelectItem value="final">Final Payment</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Method</Label>
                <Select value={payForm.method} onValueChange={(v) => setPayForm({ ...payForm, method: v || 'Bank' })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Bank">Bank Transfer</SelectItem>
                    <SelectItem value="Cash">Cash</SelectItem>
                    <SelectItem value="MFS">bKash / Nagad</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Reference / Note</Label>
                <Input
                  placeholder="Cheque / TxID"
                  value={payForm.reference}
                  onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })}
                />
              </div>
              <Button
                onClick={async () => {
                  const ok = await runAction(
                    { action: 'add_payment', ...payForm, amount: Number(payForm.amount) },
                    'Payment recorded & Money Receipt generated'
                  );
                  if (ok) setPayForm({ amount: '', method: 'Bank', type: 'partial', reference: '', note: '' });
                }}
              >
                <Plus className="h-4 w-4 mr-1" /> Record Payment
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4">
              {/* Mobile Card View */}
              <div className="md:hidden space-y-3">
                {(!order.payments || order.payments.length === 0) ? (
                  <div className="text-center text-sm text-muted-foreground py-6">
                    No payments recorded yet.
                  </div>
                ) : (
                  (order.payments || []).map((p: any) => (
                    <div key={p._id || p.receiptCode} className="rounded-xl border border-border bg-card p-3.5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-primary">{p.receiptCode}</span>
                        <Badge variant="outline" className="uppercase text-xs">{p.type}</Badge>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/40 p-2.5 text-xs">
                        <div>
                          <div className="text-muted-foreground">Amount</div>
                          <div className="font-mono font-semibold text-foreground mt-0.5">{fmt(p.amount)}</div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Date</div>
                          <div className="text-foreground mt-0.5">{new Date(p.date).toLocaleDateString()}</div>
                        </div>
                        <div className="col-span-2">
                          <div className="text-muted-foreground">Method</div>
                          <div className="text-foreground mt-0.5">
                            {p.method}
                            {p.reference ? ` • ${p.reference}` : ''}
                          </div>
                        </div>
                      </div>

                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        onClick={() => generateMoneyReceiptPdf(order, p)}
                      >
                        <Receipt className="h-3.5 w-3.5 mr-1" /> Receipt PDF
                      </Button>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Receipt #</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Type & Method</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Receipt PDF</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(order.payments || []).map((p: any) => (
                      <TableRow key={p._id || p.receiptCode}>
                        <TableCell className="font-mono text-xs">{p.receiptCode}</TableCell>
                        <TableCell>{new Date(p.date).toLocaleDateString()}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="uppercase text-xs mr-1">{p.type}</Badge>
                          {p.method}
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold">{fmt(p.amount)}</TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" variant="outline" onClick={() => generateMoneyReceiptPdf(order, p)}>
                            <Receipt className="h-3.5 w-3.5 mr-1" /> PDF
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* PARTIAL / FINAL DELIVERIES */}
        <TabsContent value="deliveries" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Record Partial / Final Delivery Batch</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
              <div>
                <Label>Item</Label>
                <Select value={delForm.productName} onValueChange={(v) => setDelForm({ ...delForm, productName: v || '' })}>
                  <SelectTrigger><SelectValue placeholder="Select item" /></SelectTrigger>
                  <SelectContent>
                    {(order.items || []).map((it: any, idx: number) => (
                      <SelectItem key={idx} value={it.productName}>
                        {it.productName} ({it.deliveredQuantity || 0}/{it.quantity})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Qty Delivered</Label>
                <Input
                  type="number"
                  min="1"
                  value={delForm.quantityDelivered}
                  onChange={(e) => setDelForm({ ...delForm, quantityDelivered: e.target.value })}
                />
              </div>
              <div>
                <Label>Receiver Name</Label>
                <Input
                  placeholder="Recipient"
                  value={delForm.receiverName}
                  onChange={(e) => setDelForm({ ...delForm, receiverName: e.target.value })}
                />
              </div>
              <div>
                <Label>Courier / Vehicle</Label>
                <Input
                  placeholder="Van / Courier"
                  value={delForm.courierOrVehicle}
                  onChange={(e) => setDelForm({ ...delForm, courierOrVehicle: e.target.value })}
                />
              </div>
              <Button
                onClick={async () => {
                  const ok = await runAction(
                    {
                      action: 'add_delivery',
                      items: [{ productName: delForm.productName, quantityDelivered: Number(delForm.quantityDelivered) }],
                      receiverName: delForm.receiverName,
                      courierOrVehicle: delForm.courierOrVehicle,
                      notes: delForm.notes,
                    },
                    'Delivery challan recorded'
                  );
                  if (ok) setDelForm((p) => ({ ...p, quantityDelivered: '1', receiverName: '', courierOrVehicle: '' }));
                }}
              >
                <Truck className="h-4 w-4 mr-1" /> Add Delivery
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4">
              {/* Mobile Card View */}
              <div className="md:hidden space-y-3">
                {(!order.deliveries || order.deliveries.length === 0) ? (
                  <div className="text-center text-sm text-muted-foreground py-6">
                    No deliveries recorded yet.
                  </div>
                ) : (
                  (order.deliveries || []).map((d: any) => (
                    <div key={d._id || d.challanCode} className="rounded-xl border border-border bg-card p-3.5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-primary">{d.challanCode}</span>
                        <Badge variant="outline">{d.status}</Badge>
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/40 p-2.5 text-xs">
                        <div>
                          <div className="text-muted-foreground">Date</div>
                          <div className="text-foreground mt-0.5">{new Date(d.date).toLocaleDateString()}</div>
                        </div>
                        <div>
                          <div className="text-muted-foreground">Items</div>
                          <div className="text-foreground font-medium mt-0.5">{(d.items || []).length} line(s)</div>
                        </div>
                        <div className="col-span-2 space-y-0.5 pt-1 border-t border-border/60">
                          {(d.items || []).map((i: any, idx: number) => (
                            <div key={idx} className="text-foreground">
                              • {i.productName} × {i.quantityDelivered}
                            </div>
                          ))}
                        </div>
                      </div>

                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full"
                        onClick={() => generateDeliveryChallanPdf(order, d)}
                      >
                        <Truck className="h-3.5 w-3.5 mr-1" /> Challan PDF
                      </Button>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Challan #</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Delivered Items</TableHead>
                      <TableHead className="text-right">Challan PDF</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(order.deliveries || []).map((d: any) => (
                      <TableRow key={d._id || d.challanCode}>
                        <TableCell className="font-mono text-xs">{d.challanCode}</TableCell>
                        <TableCell>{new Date(d.date).toLocaleDateString()}</TableCell>
                        <TableCell><Badge variant="outline">{d.status}</Badge></TableCell>
                        <TableCell className="text-xs">
                          {(d.items || []).map((i: any, idx: number) => (
                            <div key={idx}>{i.productName} × {i.quantityDelivered}</div>
                          ))}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" variant="outline" onClick={() => generateDeliveryChallanPdf(order, d)}>
                            <Truck className="h-3.5 w-3.5 mr-1" /> PDF
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ATTACHMENTS */}
        <TabsContent value="attachments" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Paperclip className="h-4 w-4" /> Attach Design, Product Image or PO Document
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div>
                <Label>File Title</Label>
                <Input
                  placeholder="e.g. Mug Artwork v2"
                  value={attForm.name}
                  onChange={(e) => setAttForm({ ...attForm, name: e.target.value })}
                />
              </div>
              <div>
                <Label>Document / Image URL</Label>
                <Input
                  placeholder="https://..."
                  value={attForm.url}
                  onChange={(e) => setAttForm({ ...attForm, url: e.target.value })}
                />
              </div>
              <div>
                <Label>Type</Label>
                <Select value={attForm.type} onValueChange={(v) => setAttForm({ ...attForm, type: v || 'design' })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="design">Design / Artwork</SelectItem>
                    <SelectItem value="product_image">Product Image</SelectItem>
                    <SelectItem value="po_document">PO / Document</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                onClick={async () => {
                  const ok = await runAction({ action: 'add_attachment', ...attForm }, 'Attachment added');
                  if (ok) setAttForm({ name: '', url: '', type: 'design' });
                }}
              >
                <Plus className="h-4 w-4 mr-1" /> Attach
              </Button>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(order.attachments || []).map((a: any, i: number) => (
              <Card key={i}>
                <CardContent className="p-4 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-sm">{a.name}</div>
                    <Badge variant="outline" className="text-xs mt-1">{a.type}</Badge>
                  </div>
                  <a href={a.url} target="_blank" rel="noopener noreferrer">
                    <Button size="sm" variant="outline">View</Button>
                  </a>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* COMPLETE HISTORY */}
        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="h-4 w-4" /> Complete Order Change & Transaction History
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {[...(order.history || [])].reverse().map((h: any, idx: number) => (
                <div key={idx} className="border-l-2 border-primary pl-3 py-1">
                  <div className="text-sm font-medium">{h.summary}</div>
                  <div className="text-xs text-muted-foreground">
                    {h.action} • {h.actorEmail || 'system'} • {new Date(h.timestamp).toLocaleString()}
                  </div>
                </div>
              ))}
              {(!order.history || order.history.length === 0) && (
                <div className="text-sm text-muted-foreground">No history logged yet.</div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
