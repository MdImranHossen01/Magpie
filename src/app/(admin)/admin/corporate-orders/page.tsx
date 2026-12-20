'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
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
import { Briefcase, Plus, Trash2, Lock, Edit3, Loader2, RefreshCw, Search, FileText } from 'lucide-react';
import { toast } from 'sonner';

const STATUSES = ['Draft', 'Confirmed', 'In Production', 'Partially Delivered', 'Delivered', 'Completed', 'Cancelled'] as const;

export default function AdminCorporateOrdersPage() {
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<any[]>([]);
  const [summary, setSummary] = useState({
    totalSales: 0,
    totalCost: 0,
    netProfit: 0,
    totalReceivable: 0,
    totalPayable: 0,
  });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const emptyForm = {
    customerName: '',
    companyName: '',
    customerPhone: '',
    customerEmail: '',
    customerAddress: '',
    orderDate: new Date().toISOString().slice(0, 10),
    deliveryDate: '',
    status: 'Confirmed',
    items: [{ productName: '', quantity: 100, purchasePrice: 0, sellingPrice: 0 }],
    designCost: 0,
    printingCost: 0,
    packagingCost: 0,
    transportCost: 0,
    otherCost: 0,
    otherCostNote: '',
    customerAdvance: 0,
    customerPaid: 0,
    supplierName: '',
    supplierPaid: 0,
    notes: '',
  };

  const [form, setForm] = useState<any>(emptyForm);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await fetch(`/api/admin/corporate-orders?${params.toString()}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setOrders(data.orders || []);
        setSummary(data.summary || summary);
      }
    } catch {
      toast.error('Failed to load corporate orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [statusFilter]);

  const openNew = () => {
    setEditingOrder(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (o: any) => {
    if (o.isLocked) {
      toast.error('This order is locked because profit has already been distributed.');
      return;
    }
    setEditingOrder(o);
    setForm({
      customerName: o.customerName || '',
      companyName: o.companyName || '',
      customerPhone: o.customerPhone || '',
      customerEmail: o.customerEmail || '',
      customerAddress: o.customerAddress || '',
      orderDate: o.orderDate ? new Date(o.orderDate).toISOString().slice(0, 10) : '',
      deliveryDate: o.deliveryDate ? new Date(o.deliveryDate).toISOString().slice(0, 10) : '',
      status: o.status || 'Confirmed',
      items: o.items?.length
        ? o.items.map((i: any) => ({
            productName: i.productName,
            quantity: i.quantity,
            purchasePrice: i.purchasePrice,
            sellingPrice: i.sellingPrice,
          }))
        : [{ productName: '', quantity: 1, purchasePrice: 0, sellingPrice: 0 }],
      designCost: o.designCost || 0,
      printingCost: o.printingCost || 0,
      packagingCost: o.packagingCost || 0,
      transportCost: o.transportCost || 0,
      otherCost: o.otherCost || 0,
      otherCostNote: o.otherCostNote || '',
      customerAdvance: o.customerAdvance || 0,
      customerPaid: o.customerPaid || 0,
      supplierName: o.supplierName || '',
      supplierPaid: o.supplierPaid || 0,
      notes: o.notes || '',
    });
    setModalOpen(true);
  };

  // Live preview math
  const previewSales = (form.items || []).reduce(
    (s: number, it: any) => s + (Number(it.quantity) || 0) * (Number(it.sellingPrice) || 0),
    0
  );
  const previewPurchase = (form.items || []).reduce(
    (s: number, it: any) => s + (Number(it.quantity) || 0) * (Number(it.purchasePrice) || 0),
    0
  );
  const previewExtra =
    (Number(form.designCost) || 0) +
    (Number(form.printingCost) || 0) +
    (Number(form.packagingCost) || 0) +
    (Number(form.transportCost) || 0) +
    (Number(form.otherCost) || 0);
  const previewNetProfit = previewSales - previewPurchase - previewExtra;

  const handleSave = async () => {
    if (!form.customerName.trim() || !form.customerPhone.trim()) {
      toast.error('Customer name and phone are required');
      return;
    }
    const validItems = (form.items || []).filter((i: any) => i.productName?.trim());
    if (validItems.length === 0) {
      toast.error('Add at least one product item');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/admin/corporate-orders', {
        method: editingOrder ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          editingOrder
            ? { orderId: editingOrder._id, ...form, items: validItems }
            : { ...form, items: validItems }
        ),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(editingOrder ? 'Corporate order updated!' : 'Corporate order created!');
        setModalOpen(false);
        fetchOrders();
      } else {
        toast.error(data.error || 'Failed to save order');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 space-y-5 w-full min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight flex items-center gap-2">
            <Briefcase className="h-6 w-6 text-primary" />
            Corporate Orders & Costing
          </h2>
          <p className="text-xs md:text-sm text-muted-foreground">
            Track Order-wise Purchase, Design, Printing, Packaging, Transport, Net Profit/Loss, Customer Receivable & Supplier Payable
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={fetchOrders}>
            <RefreshCw className="h-4 w-4 mr-1" />
            Refresh
          </Button>
          <Button size="sm" onClick={openNew}>
            <Plus className="h-4 w-4 mr-1" />
            New Corporate Order
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Sales</CardDescription>
            <CardTitle className="text-xl">৳{summary.totalSales.toLocaleString()}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Cost</CardDescription>
            <CardTitle className="text-xl">৳{summary.totalCost.toLocaleString()}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Net Profit</CardDescription>
            <CardTitle className={`text-xl ${summary.netProfit >= 0 ? 'text-primary' : 'text-destructive'}`}>
              ৳{summary.netProfit.toLocaleString()}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Customer Receivable</CardDescription>
            <CardTitle className="text-xl">৳{summary.totalReceivable.toLocaleString()}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Supplier Payable</CardDescription>
            <CardTitle className="text-xl">৳{summary.totalPayable.toLocaleString()}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Search & Status */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['all', ...STATUSES] as const).map((s) => (
            <Button
              key={s}
              size="sm"
              variant={statusFilter === s ? 'default' : 'outline'}
              onClick={() => setStatusFilter(s)}
              className="text-xs"
            >
              {s === 'all' ? 'All' : s}
            </Button>
          ))}
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="h-4 w-4 absolute left-2.5 top-2.5 text-muted-foreground" />
            <Input
              className="pl-8 h-9 text-xs"
              placeholder="Search code, customer, company..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchOrders()}
            />
          </div>
          <Button size="sm" variant="secondary" onClick={fetchOrders}>
            Search
          </Button>
        </div>
      </div>

      {/* Orders Table */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : orders.length === 0 ? (
            <div className="text-center py-12 text-sm text-muted-foreground">
              No corporate orders found.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order / Date</TableHead>
                  <TableHead>Customer / Company</TableHead>
                  <TableHead className="text-right">Sales</TableHead>
                  <TableHead className="text-right">Purchase + Extra</TableHead>
                  <TableHead className="text-right">Net Profit</TableHead>
                  <TableHead className="text-right">Cust. Due / Supp. Payable</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((o) => (
                  <TableRow key={o._id}>
                    <TableCell className="text-xs">
                      <div className="font-mono font-semibold">{o.orderCode}</div>
                      <div className="text-muted-foreground">
                        {new Date(o.orderDate).toLocaleDateString()}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs">
                      <div className="font-semibold text-sm">{o.customerName}</div>
                      {o.companyName && <div className="text-muted-foreground">{o.companyName}</div>}
                      <div className="text-muted-foreground">{o.customerPhone}</div>
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      ৳{(o.totalSales || 0).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right text-xs">
                      <div>Buy: ৳{(o.totalPurchaseCost || 0).toLocaleString()}</div>
                      <div className="text-muted-foreground">
                        Exp: ৳{(o.totalExtraExpenses || 0).toLocaleString()}
                      </div>
                    </TableCell>
                    <TableCell
                      className={`text-right font-bold ${
                        (o.netProfit || 0) >= 0 ? 'text-primary' : 'text-destructive'
                      }`}
                    >
                      ৳{(o.netProfit || 0).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right text-xs">
                      <div>Due: ৳{(o.customerDue || 0).toLocaleString()}</div>
                      <div className="text-muted-foreground">
                        Payable: ৳{(o.supplierPayable || 0).toLocaleString()}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={o.status === 'Completed' || o.status === 'Delivered' ? 'default' : 'secondary'}>
                        {o.isLocked && <Lock className="h-3 w-3 mr-1" />}
                        {o.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Link href={`/admin/corporate-orders/${o._id}`}>
                          <Button size="sm" variant="outline" className="h-8 text-xs">
                            <FileText className="h-3.5 w-3.5 mr-1" /> Manage / PDF
                          </Button>
                        </Link>
                        <Button
                          size="icon"
                          variant="ghost"
                          disabled={o.isLocked}
                          onClick={() => openEdit(o)}
                          title={o.isLocked ? 'Locked after profit distribution' : 'Edit Order'}
                        >
                          <Edit3 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Corporate Order Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingOrder ? `Edit ${editingOrder.orderCode}` : 'New Corporate Order'}</DialogTitle>
            <DialogDescription>
              Enter items, purchase/selling prices, design/printing/packaging/transport costs, and advance/supplier payments.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Customer Info */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-medium">Customer Name *</label>
                <Input
                  value={form.customerName}
                  onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs font-medium">Company Name</label>
                <Input
                  value={form.companyName}
                  onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs font-medium">Phone *</label>
                <Input
                  value={form.customerPhone}
                  onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs font-medium">Order Date</label>
                <Input
                  type="date"
                  value={form.orderDate}
                  onChange={(e) => setForm({ ...form, orderDate: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs font-medium">Status</label>
                <select
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium">Supplier Name</label>
                <Input
                  value={form.supplierName}
                  onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
                />
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-2 border border-border rounded-lg p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Order Items (Quantity, Purchase & Selling Price)</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setForm({
                      ...form,
                      items: [...form.items, { productName: '', quantity: 10, purchasePrice: 0, sellingPrice: 0 }],
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  Add Item
                </Button>
              </div>
              {form.items.map((it: any, idx: number) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <Input
                    className="col-span-5 h-8 text-xs"
                    placeholder="Product Name (e.g. Custom Mug)"
                    value={it.productName}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].productName = e.target.value;
                      setForm({ ...form, items: next });
                    }}
                  />
                  <Input
                    type="number"
                    className="col-span-2 h-8 text-xs"
                    placeholder="Qty"
                    value={it.quantity}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].quantity = Number(e.target.value);
                      setForm({ ...form, items: next });
                    }}
                  />
                  <Input
                    type="number"
                    className="col-span-2 h-8 text-xs"
                    placeholder="Buy ৳"
                    value={it.purchasePrice}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].purchasePrice = Number(e.target.value);
                      setForm({ ...form, items: next });
                    }}
                  />
                  <Input
                    type="number"
                    className="col-span-2 h-8 text-xs"
                    placeholder="Sell ৳"
                    value={it.sellingPrice}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].sellingPrice = Number(e.target.value);
                      setForm({ ...form, items: next });
                    }}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="col-span-1 h-8 w-8"
                    onClick={() => {
                      if (form.items.length <= 1) return;
                      setForm({ ...form, items: form.items.filter((_: any, i: number) => i !== idx) });
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>

            {/* Extra Order Costs */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <div>
                <label className="text-xs font-medium">Design Cost</label>
                <Input
                  type="number"
                  value={form.designCost}
                  onChange={(e) => setForm({ ...form, designCost: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="text-xs font-medium">Printing Cost</label>
                <Input
                  type="number"
                  value={form.printingCost}
                  onChange={(e) => setForm({ ...form, printingCost: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="text-xs font-medium">Packaging</label>
                <Input
                  type="number"
                  value={form.packagingCost}
                  onChange={(e) => setForm({ ...form, packagingCost: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="text-xs font-medium">Transport</label>
                <Input
                  type="number"
                  value={form.transportCost}
                  onChange={(e) => setForm({ ...form, transportCost: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="text-xs font-medium">Other Cost</label>
                <Input
                  type="number"
                  value={form.otherCost}
                  onChange={(e) => setForm({ ...form, otherCost: Number(e.target.value) })}
                />
              </div>
            </div>

            {/* Payments */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-medium">Customer Advance (৳)</label>
                <Input
                  type="number"
                  value={form.customerAdvance}
                  onChange={(e) => setForm({ ...form, customerAdvance: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="text-xs font-medium">Total Customer Paid (৳)</label>
                <Input
                  type="number"
                  value={form.customerPaid}
                  onChange={(e) => setForm({ ...form, customerPaid: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="text-xs font-medium">Supplier Paid (৳)</label>
                <Input
                  type="number"
                  value={form.supplierPaid}
                  onChange={(e) => setForm({ ...form, supplierPaid: Number(e.target.value) })}
                />
              </div>
            </div>

            {/* Live P&L Summary Bar */}
            <div className="rounded-lg bg-muted/40 border border-border p-3 flex flex-wrap justify-between gap-3 text-xs font-semibold">
              <span>Sales: ৳{previewSales.toLocaleString()}</span>
              <span>Purchase: ৳{previewPurchase.toLocaleString()}</span>
              <span>Extra Exp: ৳{previewExtra.toLocaleString()}</span>
              <span className={previewNetProfit >= 0 ? 'text-primary' : 'text-destructive'}>
                Est. Net Profit: ৳{previewNetProfit.toLocaleString()}
              </span>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Save Order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
