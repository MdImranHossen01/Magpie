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
import { Briefcase, Plus, Trash2, Lock, Edit3, Loader2, RefreshCw, Search, FileText, Building2, Package, Receipt, Wallet } from 'lucide-react';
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
  const [accounts, setAccounts] = useState<any[]>([]);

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
    receiveAccountId: '',
    payAccountId: '',
    notes: '',
  };

  const [form, setForm] = useState<any>(emptyForm);

  useEffect(() => {
    fetch('/api/admin/accounts')
      .then((r) => (r.ok ? r.json() : { accounts: [] }))
      .then((data) => {
        const list = (data.accounts || []).filter(
          (a: any) => !['AR', 'AP'].includes(String(a.code || '').toUpperCase())
        );
        setAccounts(list);
      })
      .catch(() => {});
  }, []);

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
    const defaultCash = accounts.find((a) => a.code === 'CASH' || a.category === 'Cash');
    setForm({
      ...emptyForm,
      receiveAccountId: defaultCash?._id || accounts[0]?._id || '',
      payAccountId: defaultCash?._id || accounts[0]?._id || '',
    });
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
  const previewTotalCost = previewPurchase + previewExtra;
  const previewNetProfit = previewSales - previewTotalCost;
  const previewMargin = previewSales > 0 ? Math.round((previewNetProfit / previewSales) * 100) : 0;
  const previewCustomerPaid = Math.max(Number(form.customerAdvance) || 0, Number(form.customerPaid) || 0);
  const previewCustomerDue = Math.max(0, previewSales - previewCustomerPaid);
  const previewSupplierPayable = Math.max(0, previewPurchase - (Number(form.supplierPaid) || 0));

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
            <>
              {/* Mobile Card View */}
              <div className="md:hidden divide-y divide-border">
                {orders.map((o) => (
                  <div key={o._id} className="p-4 space-y-3 bg-card">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-primary">{o.orderCode}</span>
                          <span className="text-[11px] text-muted-foreground">
                            {new Date(o.orderDate).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="font-semibold text-sm text-foreground truncate mt-0.5">{o.customerName}</p>
                        {o.companyName && (
                          <p className="text-xs text-muted-foreground truncate">{o.companyName}</p>
                        )}
                        <p className="text-xs text-muted-foreground">{o.customerPhone}</p>
                      </div>
                      <Badge
                        variant={o.status === 'Completed' || o.status === 'Delivered' ? 'default' : 'secondary'}
                        className="shrink-0 text-[11px]"
                      >
                        {o.isLocked && <Lock className="h-3 w-3 mr-1" />}
                        {o.status}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/40 border border-border/60 p-2.5 text-xs">
                      <div>
                        <span className="text-[11px] text-muted-foreground block">Sales</span>
                        <span className="font-bold text-foreground">৳{(o.totalSales || 0).toLocaleString()}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-muted-foreground block">Net Profit</span>
                        <span className={`font-bold ${(o.netProfit || 0) >= 0 ? 'text-primary' : 'text-destructive'}`}>
                          ৳{(o.netProfit || 0).toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-muted-foreground block">Purchase + Extra</span>
                        <span className="font-medium text-foreground">
                          ৳{((o.totalPurchaseCost || 0) + (o.totalExtraExpenses || 0)).toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-muted-foreground block">Cust. Due / Payable</span>
                        <span className="font-medium text-foreground">
                          ৳{(o.customerDue || 0).toLocaleString()} / ৳{(o.supplierPayable || 0).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <Link href={`/admin/corporate-orders/${o._id}`} className="flex-1">
                        <Button size="sm" variant="outline" className="w-full h-8 text-xs">
                          <FileText className="h-3.5 w-3.5 mr-1.5" /> Manage / PDF
                        </Button>
                      </Link>
                      <Button
                        size="sm"
                        variant="secondary"
                        className="h-8 text-xs"
                        disabled={o.isLocked}
                        onClick={() => openEdit(o)}
                        title={o.isLocked ? 'Locked after profit distribution' : 'Edit Order'}
                      >
                        <Edit3 className="h-3.5 w-3.5 mr-1" /> Edit
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block">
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
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Corporate Order Modal — ERP-Grade */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="w-[96vw] max-w-4xl max-h-[92vh] p-0 gap-0 flex flex-col overflow-hidden">
          <DialogHeader className="px-5 py-4 border-b border-border bg-muted/30 shrink-0">
            <DialogTitle className="flex items-center gap-2 text-lg">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Briefcase className="h-4 w-4" />
              </span>
              <span>{editingOrder ? `Edit Corporate Order — ${editingOrder.orderCode}` : 'New Corporate Order'}</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              Auto-syncs with Ledger (AR/AP), Accounts (Cash/Bank/MFS), Income & Expense, and Dashboard reports.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            {/* Section 1: Customer & Order Info */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                <Building2 className="h-3.5 w-3.5" />
                <span>Customer & Order Details</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Customer Name *</label>
                  <Input
                    placeholder="e.g. Md. Karim"
                    value={form.customerName}
                    onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Company / Organization</label>
                  <Input
                    placeholder="e.g. Prime Bank PLC"
                    value={form.companyName}
                    onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Phone Number *</label>
                  <Input
                    placeholder="01XXXXXXXXX"
                    value={form.customerPhone}
                    onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Email (Optional)</label>
                  <Input
                    type="email"
                    placeholder="client@company.com"
                    value={form.customerEmail}
                    onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Order Date</label>
                  <Input
                    type="date"
                    value={form.orderDate}
                    onChange={(e) => setForm({ ...form, orderDate: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Expected Delivery Date</label>
                  <Input
                    type="date"
                    value={form.deliveryDate}
                    onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Order Status</label>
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
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Supplier / Vendor Name</label>
                  <Input
                    placeholder="e.g. Dhaka Gift Wholesale"
                    value={form.supplierName}
                    onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-foreground">Delivery Address</label>
                  <Input
                    placeholder="Gulshan, Dhaka"
                    value={form.customerAddress}
                    onChange={(e) => setForm({ ...form, customerAddress: e.target.value })}
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Order Line Items */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                  <Package className="h-3.5 w-3.5" />
                  <span>Order Items & Unit Costing</span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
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

              {/* Desktop Column Headers */}
              <div className="hidden sm:grid grid-cols-12 gap-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <span className="col-span-4">Product Name</span>
                <span className="col-span-2">Qty</span>
                <span className="col-span-2">Buy Price (৳)</span>
                <span className="col-span-2">Sell Price (৳)</span>
                <span className="col-span-1 text-right">Total</span>
                <span className="col-span-1 text-right" />
              </div>

              <div className="space-y-2.5">
                {form.items.map((it: any, idx: number) => {
                  const lineSales = (Number(it.quantity) || 0) * (Number(it.sellingPrice) || 0);
                  const lineBuy = (Number(it.quantity) || 0) * (Number(it.purchasePrice) || 0);
                  const lineProfit = lineSales - lineBuy;
                  return (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-lg border border-border/60 bg-muted/20 p-2.5 sm:p-1.5 sm:border-0 sm:bg-transparent"
                    >
                      <div className="sm:col-span-4">
                        <label className="sm:hidden text-[11px] text-muted-foreground">Product Name</label>
                        <Input
                          className="h-9 text-xs"
                          placeholder="Product Name (e.g. Engraved Metal Pen)"
                          value={it.productName}
                          onChange={(e) => {
                            const next = [...form.items];
                            next[idx].productName = e.target.value;
                            setForm({ ...form, items: next });
                          }}
                        />
                      </div>
                      <div className="grid grid-cols-3 sm:contents gap-2">
                        <div className="sm:col-span-2">
                          <label className="sm:hidden text-[11px] text-muted-foreground">Qty</label>
                          <Input
                            type="number"
                            min={1}
                            className="h-9 text-xs"
                            placeholder="Qty"
                            value={it.quantity}
                            onChange={(e) => {
                              const next = [...form.items];
                              next[idx].quantity = Number(e.target.value);
                              setForm({ ...form, items: next });
                            }}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="sm:hidden text-[11px] text-muted-foreground">Buy (৳)</label>
                          <Input
                            type="number"
                            min={0}
                            className="h-9 text-xs"
                            placeholder="Buy ৳"
                            value={it.purchasePrice}
                            onChange={(e) => {
                              const next = [...form.items];
                              next[idx].purchasePrice = Number(e.target.value);
                              setForm({ ...form, items: next });
                            }}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="sm:hidden text-[11px] text-muted-foreground">Sell (৳)</label>
                          <Input
                            type="number"
                            min={0}
                            className="h-9 text-xs"
                            placeholder="Sell ৳"
                            value={it.sellingPrice}
                            onChange={(e) => {
                              const next = [...form.items];
                              next[idx].sellingPrice = Number(e.target.value);
                              setForm({ ...form, items: next });
                            }}
                          />
                        </div>
                      </div>
                      <div className="sm:col-span-1 flex sm:flex-col items-center sm:items-end justify-between text-right text-xs">
                        <span className="font-semibold text-foreground">৳{lineSales.toLocaleString()}</span>
                        <span className={`text-[10px] font-medium ${lineProfit >= 0 ? 'text-primary' : 'text-destructive'}`}>
                          {lineProfit >= 0 ? '+' : ''}৳{lineProfit.toLocaleString()}
                        </span>
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          disabled={form.items.length <= 1}
                          onClick={() => {
                            if (form.items.length <= 1) return;
                            setForm({ ...form, items: form.items.filter((_: any, i: number) => i !== idx) });
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Section 3: Extra Production & Logistics Costs */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                <Receipt className="h-3.5 w-3.5" />
                <span>Production, Branding & Logistics Costs</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Design (৳)</label>
                  <Input
                    type="number"
                    min={0}
                    value={form.designCost}
                    onChange={(e) => setForm({ ...form, designCost: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Printing (৳)</label>
                  <Input
                    type="number"
                    min={0}
                    value={form.printingCost}
                    onChange={(e) => setForm({ ...form, printingCost: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Packaging (৳)</label>
                  <Input
                    type="number"
                    min={0}
                    value={form.packagingCost}
                    onChange={(e) => setForm({ ...form, packagingCost: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Transport (৳)</label>
                  <Input
                    type="number"
                    min={0}
                    value={form.transportCost}
                    onChange={(e) => setForm({ ...form, transportCost: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1 col-span-2 sm:col-span-1">
                  <label className="text-xs font-medium">Other Cost (৳)</label>
                  <Input
                    type="number"
                    min={0}
                    value={form.otherCost}
                    onChange={(e) => setForm({ ...form, otherCost: Number(e.target.value) })}
                  />
                </div>
              </div>
            </div>

            {/* Section 4: Payments & Accounts Link */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                <Wallet className="h-3.5 w-3.5" />
                <span>Payments & Ledger Account Link</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Customer Advance (৳)</label>
                  <Input
                    type="number"
                    min={0}
                    value={form.customerAdvance}
                    onChange={(e) => {
                      const adv = Number(e.target.value);
                      setForm({
                        ...form,
                        customerAdvance: adv,
                        customerPaid: Math.max(adv, Number(form.customerPaid) || 0),
                      });
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Total Customer Paid (৳)</label>
                  <Input
                    type="number"
                    min={0}
                    value={form.customerPaid}
                    onChange={(e) => setForm({ ...form, customerPaid: Number(e.target.value) })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Supplier Paid (৳)</label>
                  <Input
                    type="number"
                    min={0}
                    value={form.supplierPaid}
                    onChange={(e) => setForm({ ...form, supplierPaid: Number(e.target.value) })}
                  />
                </div>
              </div>

              {!editingOrder && accounts.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Receive Customer Payment Into</label>
                    <select
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                      value={form.receiveAccountId}
                      onChange={(e) => setForm({ ...form, receiveAccountId: e.target.value })}
                    >
                      {accounts.map((acc) => (
                        <option key={acc._id} value={acc._id}>
                          {acc.name} ({acc.category}) — Bal: ৳{Math.round(acc.currentBalance || 0).toLocaleString()}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Pay Supplier & Extra Costs From</label>
                    <select
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                      value={form.payAccountId}
                      onChange={(e) => setForm({ ...form, payAccountId: e.target.value })}
                    >
                      {accounts.map((acc) => (
                        <option key={acc._id} value={acc._id}>
                          {acc.name} ({acc.category}) — Bal: ৳{Math.round(acc.currentBalance || 0).toLocaleString()}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-medium">Order Notes (Optional)</label>
                <Input
                  placeholder="Logo color, gift box instructions, delivery terms..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>
            </div>

            {/* Live Financial Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 rounded-xl bg-muted/40 border border-border p-3.5">
              <div>
                <span className="text-[11px] text-muted-foreground block">Total Sales</span>
                <span className="text-sm font-bold text-foreground">৳{previewSales.toLocaleString()}</span>
              </div>
              <div>
                <span className="text-[11px] text-muted-foreground block">Total Cost</span>
                <span className="text-sm font-bold text-foreground">৳{previewTotalCost.toLocaleString()}</span>
              </div>
              <div>
                <span className="text-[11px] text-muted-foreground block">Customer Due (AR)</span>
                <span className="text-sm font-bold text-foreground">৳{previewCustomerDue.toLocaleString()}</span>
              </div>
              <div>
                <span className="text-[11px] text-muted-foreground block">Supplier Payable (AP)</span>
                <span className="text-sm font-bold text-foreground">৳{previewSupplierPayable.toLocaleString()}</span>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <span className="text-[11px] text-muted-foreground block">Est. Net Profit</span>
                <span className={`text-sm font-extrabold ${previewNetProfit >= 0 ? 'text-primary' : 'text-destructive'}`}>
                  ৳{previewNetProfit.toLocaleString()} ({previewMargin}%)
                </span>
              </div>
            </div>
          </div>

          <DialogFooter className="px-5 py-3.5 border-t border-border bg-muted/30 shrink-0 flex-row justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
              {editingOrder ? 'Update Corporate Order' : 'Save Corporate Order'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
