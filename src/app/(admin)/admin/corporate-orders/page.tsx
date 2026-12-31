'use client';

import { useEffect, useRef, useState } from 'react';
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
import { Briefcase, Plus, Trash2, Lock, Edit3, Loader2, RefreshCw, Search, FileText, Building2, Package, Receipt, Wallet, History, Printer, Truck, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  generateCorporateInvoicePdf,
  generateMoneyReceiptPdf,
  generateDeliveryChallanPdf,
} from '@/lib/corporateOrderPdf';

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
  const [printAfterSave, setPrintAfterSave] = useState<'none' | 'invoice' | 'receipt'>('none');
  const modalFormRef = useRef<HTMLDivElement>(null);
  const saveBtnRef = useRef<HTMLButtonElement>(null);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [clientSuggestions, setClientSuggestions] = useState<any[]>([]);
  const [activeClientSuggestions, setActiveClientSuggestions] = useState<any[]>([]);
  const [showSuggestionsFor, setShowSuggestionsFor] = useState<'name' | 'company' | 'phone' | 'email' | null>(null);
  const [inlineProductSearch, setInlineProductSearch] = useState('');
  const [showInlineSearchDropdown, setShowInlineSearchDropdown] = useState(false);
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [productPickerSearch, setProductPickerSearch] = useState('');

  // Payment History & Quick Payment Modal
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyOrder, setHistoryOrder] = useState<any>(null);
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [quickPay, setQuickPay] = useState({
    amount: '',
    method: 'Bank',
    receiveAccountId: '',
    type: 'partial',
    reference: '',
    note: '',
  });

  const emptyForm = {
    customerName: '',
    companyName: '',
    customerPhone: '',
    customerEmail: '',
    customerAddress: '',
    orderDate: new Date().toISOString().slice(0, 10),
    deliveryDate: '',
    status: 'Confirmed',
    items: [{ productName: '', quantity: '', purchasePrice: '', sellingPrice: '' }],
    designCost: '',
    printingCost: '',
    packagingCost: '',
    transportCost: '',
    otherCost: '',
    otherCostNote: '',
    previousDue: '',
    customerAdvance: '',
    customerPaid: '',
    supplierName: '',
    supplierPaid: '',
    receiveAccountId: '',
    payAccountId: '',
    notes: '',
  };

  const toInputVal = (v: any) => (v === 0 || v === '0' || v === '' || v === null || v === undefined ? '' : v);
  const parseNumInput = (raw: string) => (raw === '' ? '' : Number(raw));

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

    fetch('/api/products?limit=100')
      .then((r) => (r.ok ? r.json() : { products: [] }))
      .then((data) => setProducts(data.products || []))
      .catch(() => {});

    fetch('/api/admin/suggest-clients')
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((res) => setClientSuggestions(res.data || []))
      .catch(() => {});
  }, []);

  const handleClientFieldSuggest = (
    field: 'name' | 'company' | 'phone' | 'email',
    val: string
  ) => {
    const q = val.trim().toLowerCase();
    if (!q) {
      setActiveClientSuggestions([]);
      setShowSuggestionsFor(null);
      return;
    }
    const filtered = clientSuggestions
      .filter((s) => {
        if (field === 'phone') return String(s.phone || '').toLowerCase().includes(q);
        if (field === 'email') return String(s.email || '').toLowerCase().includes(q);
        if (field === 'company') return String(s.companyName || '').toLowerCase().includes(q) || String(s.name || '').toLowerCase().includes(q);
        return String(s.name || '').toLowerCase().includes(q) || String(s.companyName || '').toLowerCase().includes(q);
      })
      .slice(0, 8);
    setActiveClientSuggestions(filtered);
    setShowSuggestionsFor(filtered.length > 0 ? field : null);
  };

  const handleSelectClientSuggestion = (s: any) => {
    setForm((prev: any) => ({
      ...prev,
      customerName: s.name || prev.customerName,
      companyName: s.companyName || prev.companyName,
      customerPhone: s.phone || prev.customerPhone,
      customerEmail: s.email || prev.customerEmail,
      customerAddress: s.address || prev.customerAddress,
      previousDue: Number(s.previousDue) > 0 ? Number(s.previousDue) : '',
    }));
    setActiveClientSuggestions([]);
    setShowSuggestionsFor(null);
  };

  const handleAddCatalogProduct = (prod: any, variant?: any) => {
    const vLabel = variant ? [variant.color, variant.size].filter(Boolean).join(' / ') : '';
    const displayName = vLabel ? `${prod.name} (${vLabel})` : prod.name;
    const sellPrice = Number(variant?.salePrice || variant?.price || prod.salePrice || prod.price || 0);
    const buyPrice = Number(variant?.costPrice || prod.costPrice || prod.purchasePrice || 0);
    const newItem = {
      productId: prod._id,
      sku: variant?.sku || prod.sku || '',
      productName: displayName,
      quantity: 1,
      purchasePrice: buyPrice || '',
      sellingPrice: sellPrice || '',
    };

    setForm((prev: any) => {
      const current = prev.items || [];
      if (current.length === 1 && !current[0].productName?.trim()) {
        return { ...prev, items: [newItem] };
      }
      return { ...prev, items: [...current, newItem] };
    });
    toast.success(`Added "${displayName}"`);
  };

  const openPaymentHistory = (o: any) => {
    setHistoryOrder(o);
    const defaultCash = accounts.find((a) => a.code === 'CASH' || a.category === 'Cash');
    setQuickPay({
      amount: o.customerDue > 0 ? String(o.customerDue) : '',
      method: defaultCash?.name || 'Cash',
      receiveAccountId: defaultCash?._id || accounts[0]?._id || '',
      type: o.customerDue > 0 ? 'final' : 'partial',
      reference: '',
      note: '',
    });
    setHistoryModalOpen(true);
  };

  const handleRecordQuickPayment = async () => {
    if (!historyOrder) return;
    const amt = Number(quickPay.amount);
    if (!amt || amt <= 0) {
      toast.error('Please enter a valid payment amount');
      return;
    }
    setPaySubmitting(true);
    try {
      const selectedAcc = accounts.find((a) => a._id === quickPay.receiveAccountId);
      const res = await fetch(`/api/admin/corporate-orders/${historyOrder._id}/actions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_payment',
          amount: amt,
          method: selectedAcc?.name || quickPay.method || 'Cash',
          accountCode: selectedAcc?.code || 'CASH',
          receiveAccountId: quickPay.receiveAccountId || undefined,
          type: quickPay.type,
          reference: quickPay.reference.trim(),
          note: quickPay.note.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record payment');
      toast.success('Payment recorded & receipt generated!');
      setHistoryOrder(data.order);
      setQuickPay((p) => ({
        ...p,
        amount: data.order?.customerDue > 0 ? String(data.order.customerDue) : '',
        reference: '',
        note: '',
      }));
      fetchOrders();
    } catch (err: any) {
      toast.error(err.message || 'Network error');
    } finally {
      setPaySubmitting(false);
    }
  };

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
            quantity: toInputVal(i.quantity),
            purchasePrice: toInputVal(i.purchasePrice),
            sellingPrice: toInputVal(i.sellingPrice),
          }))
        : [{ productName: '', quantity: '', purchasePrice: '', sellingPrice: '' }],
      designCost: toInputVal(o.designCost),
      printingCost: toInputVal(o.printingCost),
      packagingCost: toInputVal(o.packagingCost),
      transportCost: toInputVal(o.transportCost),
      otherCost: toInputVal(o.otherCost),
      otherCostNote: o.otherCostNote || '',
      previousDue: toInputVal(o.previousDue),
      customerAdvance: toInputVal(o.customerAdvance),
      customerPaid: toInputVal(o.customerPaid),
      supplierName: o.supplierName || '',
      supplierPaid: toInputVal(o.supplierPaid),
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
  const previewPreviousDue = Math.max(0, Number(form.previousDue) || 0);
  const previewGrandTotal = previewSales + previewPreviousDue;
  const previewCustomerPaid = Math.max(Number(form.customerAdvance) || 0, Number(form.customerPaid) || 0);
  const previewCustomerDue = Math.max(0, previewGrandTotal - previewCustomerPaid);
  const previewSupplierPayable = Math.max(0, previewPurchase - (Number(form.supplierPaid) || 0));

  const handleSave = async () => {
    if (!form.customerName.trim() || !form.customerPhone.trim()) {
      toast.error('Customer name and phone are required');
      return;
    }
    const validItems = (form.items || [])
      .filter((i: any) => i.productName?.trim())
      .map((i: any) => ({
        ...i,
        quantity: Math.max(1, Number(i.quantity) || 1),
        purchasePrice: Math.max(0, Number(i.purchasePrice) || 0),
        sellingPrice: Math.max(0, Number(i.sellingPrice) || 0),
      }));
    if (validItems.length === 0) {
      toast.error('Add at least one product item');
      return;
    }

    const sanitizedPayload = {
      ...form,
      items: validItems,
      designCost: Number(form.designCost) || 0,
      printingCost: Number(form.printingCost) || 0,
      packagingCost: Number(form.packagingCost) || 0,
      transportCost: Number(form.transportCost) || 0,
      otherCost: Number(form.otherCost) || 0,
      previousDue: Number(form.previousDue) || 0,
      customerAdvance: Number(form.customerAdvance) || 0,
      customerPaid: Number(form.customerPaid) || 0,
      supplierPaid: Number(form.supplierPaid) || 0,
    };

    setSaving(true);
    try {
      const res = await fetch('/api/admin/corporate-orders', {
        method: editingOrder ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          editingOrder
            ? { orderId: editingOrder._id, ...sanitizedPayload }
            : sanitizedPayload
        ),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(editingOrder ? 'Corporate order updated!' : 'Corporate order created!');
        const savedOrder = data.order;
        setModalOpen(false);
        fetchOrders();
        if (savedOrder) {
          if (printAfterSave === 'invoice') generateCorporateInvoicePdf(savedOrder);
          else if (printAfterSave === 'receipt') generateMoneyReceiptPdf(savedOrder);
        }
      } else {
        toast.error(data.error || 'Failed to save order');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setSaving(false);
    }
  };

  // Keyboard navigation: Enter moves to next input/select field; Ctrl+Enter saves immediately
  const handleModalKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Enter') return;
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      if (!saving) handleSave();
      return;
    }
    const target = e.target as HTMLElement;
    const tag = target.tagName.toLowerCase();
    if (tag !== 'input' && tag !== 'select') return;
    if (target.getAttribute('data-no-enter-nav') === 'true') return;

    e.preventDefault();
    const container = modalFormRef.current;
    if (!container) return;
    const focusables = Array.from(
      container.querySelectorAll<HTMLElement>(
        'input:not([type="checkbox"]):not([type="radio"]):not([disabled]):not([data-no-enter-nav="true"]), select:not([disabled])'
      )
    ).filter((el) => el.offsetParent !== null);

    const idx = focusables.indexOf(target);
    if (idx >= 0 && idx < focusables.length - 1) {
      const next = focusables[idx + 1];
      next.focus();
      if (next instanceof HTMLInputElement && next.type !== 'date') {
        next.select();
      }
    } else {
      saveBtnRef.current?.focus();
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

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs flex-1"
                        onClick={() => generateCorporateInvoicePdf(o)}
                      >
                        <Printer className="h-3.5 w-3.5 mr-1" /> Invoice
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs flex-1"
                        onClick={() => openPaymentHistory(o)}
                      >
                        <History className="h-3.5 w-3.5 mr-1" /> Payments ({o.payments?.length || 0})
                      </Button>
                      <Link href={`/admin/corporate-orders/${o._id}`}>
                        <Button size="sm" variant="secondary" className="h-8 text-xs">
                          <FileText className="h-3.5 w-3.5 mr-1" /> Manage
                        </Button>
                      </Link>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 px-2 text-xs"
                        disabled={o.isLocked}
                        onClick={() => openEdit(o)}
                        title={o.isLocked ? 'Locked after profit distribution' : 'Edit Order'}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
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
                          <div className="flex justify-end items-center gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              onClick={() => generateCorporateInvoicePdf(o)}
                              title="Generate Invoice PDF"
                            >
                              <Printer className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              onClick={() => generateMoneyReceiptPdf(o)}
                              title="Money Receipt PDF"
                            >
                              <Receipt className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs px-2"
                              onClick={() => openPaymentHistory(o)}
                              title="Payment History & Record Payment"
                            >
                              <History className="h-3.5 w-3.5 mr-1" />
                              {o.payments?.length || 0}
                            </Button>
                            <Link href={`/admin/corporate-orders/${o._id}`}>
                              <Button size="sm" variant="outline" className="h-8 text-xs">
                                <FileText className="h-3.5 w-3.5 mr-1" /> Manage
                              </Button>
                            </Link>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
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

          <div
            ref={modalFormRef}
            onKeyDown={handleModalKeyDown}
            className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
          >
            {/* Section 1: Customer & Order Info */}
            <div className="rounded-xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                <Building2 className="h-3.5 w-3.5" />
                <span>Customer & Order Details</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="space-y-1 relative">
                  <label className="text-xs font-medium text-foreground">Customer Name *</label>
                  <Input
                    placeholder="e.g. Md. Karim"
                    value={form.customerName}
                    onChange={(e) => {
                      setForm({ ...form, customerName: e.target.value });
                      handleClientFieldSuggest('name', e.target.value);
                    }}
                    onBlur={() => setTimeout(() => setShowSuggestionsFor((cur) => (cur === 'name' ? null : cur)), 180)}
                  />
                  {showSuggestionsFor === 'name' && activeClientSuggestions.length > 0 && (
                    <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-popover text-popover-foreground border border-border rounded-lg shadow-lg max-h-48 overflow-y-auto divide-y divide-border">
                      {activeClientSuggestions.map((s, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectClientSuggestion(s);
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-accent transition-colors text-xs"
                        >
                          <div className="font-semibold text-foreground flex items-center justify-between gap-2">
                            <span>{s.name}</span>
                            {Number(s.previousDue) > 0 && (
                              <span className="text-[10px] font-bold text-destructive">
                                Due: ৳{Number(s.previousDue).toLocaleString()}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {[s.companyName, s.phone, s.email].filter(Boolean).join(' • ')}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="space-y-1 relative">
                  <label className="text-xs font-medium text-foreground">Company / Organization</label>
                  <Input
                    placeholder="e.g. Prime Bank PLC"
                    value={form.companyName}
                    onChange={(e) => {
                      setForm({ ...form, companyName: e.target.value });
                      handleClientFieldSuggest('company', e.target.value);
                    }}
                    onBlur={() => setTimeout(() => setShowSuggestionsFor((cur) => (cur === 'company' ? null : cur)), 180)}
                  />
                  {showSuggestionsFor === 'company' && activeClientSuggestions.length > 0 && (
                    <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-popover text-popover-foreground border border-border rounded-lg shadow-lg max-h-48 overflow-y-auto divide-y divide-border">
                      {activeClientSuggestions.map((s, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectClientSuggestion(s);
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-accent transition-colors text-xs"
                        >
                          <div className="font-semibold text-foreground">{s.companyName || s.name}</div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {[s.name, s.phone].filter(Boolean).join(' • ')}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="space-y-1 relative">
                  <label className="text-xs font-medium text-foreground">Phone Number *</label>
                  <Input
                    placeholder="01XXXXXXXXX"
                    value={form.customerPhone}
                    onChange={(e) => {
                      setForm({ ...form, customerPhone: e.target.value });
                      handleClientFieldSuggest('phone', e.target.value);
                    }}
                    onBlur={() => setTimeout(() => setShowSuggestionsFor((cur) => (cur === 'phone' ? null : cur)), 180)}
                  />
                  {showSuggestionsFor === 'phone' && activeClientSuggestions.length > 0 && (
                    <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-popover text-popover-foreground border border-border rounded-lg shadow-lg max-h-48 overflow-y-auto divide-y divide-border">
                      {activeClientSuggestions.map((s, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectClientSuggestion(s);
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-accent transition-colors text-xs"
                        >
                          <div className="font-semibold text-foreground flex items-center justify-between gap-2">
                            <span>{s.phone} — {s.name}</span>
                            {Number(s.previousDue) > 0 && (
                              <span className="text-[10px] font-bold text-destructive">
                                Due: ৳{Number(s.previousDue).toLocaleString()}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {[s.companyName, s.email, s.address].filter(Boolean).join(' • ')}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="space-y-1 relative">
                  <label className="text-xs font-medium text-foreground">Email (Optional)</label>
                  <Input
                    type="email"
                    placeholder="client@company.com"
                    value={form.customerEmail}
                    onChange={(e) => {
                      setForm({ ...form, customerEmail: e.target.value });
                      handleClientFieldSuggest('email', e.target.value);
                    }}
                    onBlur={() => setTimeout(() => setShowSuggestionsFor((cur) => (cur === 'email' ? null : cur)), 180)}
                  />
                  {showSuggestionsFor === 'email' && activeClientSuggestions.length > 0 && (
                    <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-popover text-popover-foreground border border-border rounded-lg shadow-lg max-h-48 overflow-y-auto divide-y divide-border">
                      {activeClientSuggestions.map((s, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectClientSuggestion(s);
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-accent transition-colors text-xs"
                        >
                          <div className="font-semibold text-foreground">{s.email}</div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {[s.name, s.companyName, s.phone].filter(Boolean).join(' • ')}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                  <Package className="h-3.5 w-3.5" />
                  <span>Order Items & Unit Costing</span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    onClick={() => setProductPickerOpen(true)}
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    Select Products
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    onClick={() =>
                      setForm({
                        ...form,
                        items: [...form.items, { productName: '', quantity: '', purchasePrice: '', sellingPrice: '' }],
                      })
                    }
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    Add Custom Item
                  </Button>
                </div>
              </div>

              {/* Smart Inline Catalog Product Search (Client Bill Style) */}
              <div className="relative">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    data-no-enter-nav="true"
                    placeholder="Search catalog product by name or SKU to add..."
                    value={inlineProductSearch}
                    onChange={(e) => {
                      setInlineProductSearch(e.target.value);
                      setShowInlineSearchDropdown(true);
                    }}
                    onFocus={() => setShowInlineSearchDropdown(true)}
                    className="pl-8 pr-8 h-9 text-xs bg-background"
                  />
                  {inlineProductSearch && (
                    <button
                      type="button"
                      onClick={() => {
                        setInlineProductSearch('');
                        setShowInlineSearchDropdown(false);
                      }}
                      className="absolute right-2.5 top-2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {showInlineSearchDropdown && inlineProductSearch.trim() && (
                  <div className="absolute z-50 left-0 right-0 mt-1 bg-popover text-popover-foreground border border-border rounded-lg shadow-xl max-h-60 overflow-y-auto divide-y divide-border">
                    {products.filter(
                      (p) =>
                        p.name?.toLowerCase().includes(inlineProductSearch.toLowerCase()) ||
                        p.sku?.toLowerCase().includes(inlineProductSearch.toLowerCase())
                    ).length === 0 ? (
                      <div className="p-3 text-center text-xs text-muted-foreground">
                        No catalog products found matching &quot;{inlineProductSearch}&quot;. Use &quot;Add Custom Item&quot; to add manually.
                      </div>
                    ) : (
                      products
                        .filter(
                          (p) =>
                            p.name?.toLowerCase().includes(inlineProductSearch.toLowerCase()) ||
                            p.sku?.toLowerCase().includes(inlineProductSearch.toLowerCase())
                        )
                        .slice(0, 15)
                        .map((prod) => (
                          <div key={prod._id} className="p-2.5 hover:bg-accent/50 transition-colors">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="font-semibold text-xs text-foreground truncate">{prod.name}</p>
                                <p className="text-[11px] text-muted-foreground">
                                  {prod.sku ? `SKU: ${prod.sku}` : ''}{' '}
                                  {prod.stock !== undefined ? `| Stock: ${prod.stock}` : ''}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <span className="text-xs font-bold text-primary block">
                                  ৳{Number(prod.salePrice || prod.price || 0).toLocaleString()}
                                </span>
                                {(!prod.variants || prod.variants.length === 0) && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => {
                                      handleAddCatalogProduct(prod);
                                      setInlineProductSearch('');
                                      setShowInlineSearchDropdown(false);
                                    }}
                                    className="h-6 text-[10px] px-2 mt-1"
                                  >
                                    <Plus className="h-3 w-3 mr-0.5" /> Add
                                  </Button>
                                )}
                              </div>
                            </div>
                            {prod.variants && prod.variants.length > 0 && (
                              <div className="mt-2 pt-1.5 border-t border-border/50 flex flex-wrap gap-1 items-center">
                                <span className="text-[10px] text-muted-foreground mr-1">Variants:</span>
                                {prod.variants.map((v: any) => {
                                  const vLabel = [v.color, v.size].filter(Boolean).join(' / ') || 'Option';
                                  const vPrice = Number(v.salePrice || v.price || prod.salePrice || prod.price || 0);
                                  return (
                                    <Button
                                      key={v._id}
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => {
                                        handleAddCatalogProduct(prod, v);
                                        setInlineProductSearch('');
                                        setShowInlineSearchDropdown(false);
                                      }}
                                      className="h-6 text-[10px] px-2"
                                    >
                                      <Plus className="h-2.5 w-2.5 mr-0.5" />
                                      {vLabel} (৳{vPrice})
                                    </Button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        ))
                    )}
                  </div>
                )}
              </div>

              {/* Desktop Column Headers */}
              <div className="hidden sm:grid sm:grid-cols-[minmax(0,1fr)_72px_92px_92px_78px_32px] gap-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <span>Product Name</span>
                <span>Qty</span>
                <span>Buy (৳)</span>
                <span>Sell (৳)</span>
                <span className="text-right">Total</span>
                <span />
              </div>

              <div className="space-y-2.5">
                {form.items.map((it: any, idx: number) => {
                  const lineSales = (Number(it.quantity) || 0) * (Number(it.sellingPrice) || 0);
                  const lineBuy = (Number(it.quantity) || 0) * (Number(it.purchasePrice) || 0);
                  const lineProfit = lineSales - lineBuy;
                  return (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_72px_92px_92px_78px_32px] gap-2 items-center rounded-lg border border-border/60 bg-muted/20 p-2.5 sm:p-1 sm:border-0 sm:bg-transparent"
                    >
                      <div className="min-w-0">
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
                        <div>
                          <label className="sm:hidden text-[11px] text-muted-foreground">Qty</label>
                          <Input
                            type="number"
                            min={1}
                            className="h-9 text-xs px-2"
                            placeholder="1"
                            value={it.quantity}
                            onChange={(e) => {
                              const next = [...form.items];
                              next[idx].quantity = parseNumInput(e.target.value);
                              setForm({ ...form, items: next });
                            }}
                          />
                        </div>
                        <div>
                          <label className="sm:hidden text-[11px] text-muted-foreground">Buy (৳)</label>
                          <Input
                            type="number"
                            min={0}
                            className="h-9 text-xs px-2"
                            placeholder="0"
                            value={it.purchasePrice}
                            onChange={(e) => {
                              const next = [...form.items];
                              next[idx].purchasePrice = parseNumInput(e.target.value);
                              setForm({ ...form, items: next });
                            }}
                          />
                        </div>
                        <div>
                          <label className="sm:hidden text-[11px] text-muted-foreground">Sell (৳)</label>
                          <Input
                            type="number"
                            min={0}
                            className="h-9 text-xs px-2"
                            placeholder="0"
                            value={it.sellingPrice}
                            onChange={(e) => {
                              const next = [...form.items];
                              next[idx].sellingPrice = parseNumInput(e.target.value);
                              setForm({ ...form, items: next });
                            }}
                          />
                        </div>
                      </div>
                      <div className="flex sm:flex-col items-center sm:items-end justify-between text-right text-xs">
                        <span className="font-semibold text-foreground">৳{lineSales.toLocaleString()}</span>
                        <span className={`text-[10px] font-medium ${lineProfit >= 0 ? 'text-primary' : 'text-destructive'}`}>
                          {lineProfit >= 0 ? '+' : ''}৳{lineProfit.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-end">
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

            {/* Bottom Two-Column Layout: Left (Costs & Accounts) + Right (Bill Summary Card) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left Column: Extra Costs + Supplier & Accounts */}
              <div className="lg:col-span-7 space-y-4">
                {/* Production, Branding & Logistics Costs */}
                <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                    <Receipt className="h-3.5 w-3.5" />
                    <span>Production, Branding & Logistics Costs</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-xs font-medium">Design (৳)</label>
                      <Input
                        type="number"
                        min={0}
                        placeholder="0"
                        className="h-9 text-xs"
                        value={form.designCost}
                        onChange={(e) => setForm({ ...form, designCost: parseNumInput(e.target.value) })}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium">Printing (৳)</label>
                      <Input
                        type="number"
                        min={0}
                        placeholder="0"
                        className="h-9 text-xs"
                        value={form.printingCost}
                        onChange={(e) => setForm({ ...form, printingCost: parseNumInput(e.target.value) })}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium">Packaging (৳)</label>
                      <Input
                        type="number"
                        min={0}
                        placeholder="0"
                        className="h-9 text-xs"
                        value={form.packagingCost}
                        onChange={(e) => setForm({ ...form, packagingCost: parseNumInput(e.target.value) })}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium">Transport (৳)</label>
                      <Input
                        type="number"
                        min={0}
                        placeholder="0"
                        className="h-9 text-xs"
                        value={form.transportCost}
                        onChange={(e) => setForm({ ...form, transportCost: parseNumInput(e.target.value) })}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium">Other Cost (৳)</label>
                      <Input
                        type="number"
                        min={0}
                        placeholder="0"
                        className="h-9 text-xs"
                        value={form.otherCost}
                        onChange={(e) => setForm({ ...form, otherCost: parseNumInput(e.target.value) })}
                      />
                    </div>
                  </div>
                </div>

                {/* Accounts Link & Notes */}
                <div className="rounded-xl border border-border bg-card p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                    <Wallet className="h-3.5 w-3.5" />
                    <span>Accounts & Order Notes</span>
                  </div>
                  {!editingOrder && accounts.length > 0 && (
                    <div className="space-y-1">
                      <label className="text-xs font-medium">Receive Payment Into</label>
                      <select
                        className="w-full h-9 rounded-md border border-input bg-background px-2.5 text-xs"
                        value={form.receiveAccountId}
                        onChange={(e) => setForm({ ...form, receiveAccountId: e.target.value })}
                      >
                        {accounts.map((acc) => (
                          <option key={acc._id} value={acc._id}>
                            {acc.name} ({acc.category}) — ৳{Math.round(acc.currentBalance || 0).toLocaleString()}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Order Notes (Optional)</label>
                    <Input
                      className="h-9 text-xs"
                      placeholder="Logo color, gift box instructions, delivery terms..."
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              {/* Right Column: Bill Summary Card (Client Bill / Create Invoice Style) */}
              <div className="lg:col-span-5 rounded-xl border border-border bg-card shadow-sm p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-border pb-2.5">
                  <h4 className="text-sm font-bold text-foreground">Bill Summary</h4>
                  <Badge
                    variant={
                      previewSales > 0 && previewCustomerDue === 0
                        ? 'default'
                        : previewCustomerPaid > 0
                        ? 'secondary'
                        : 'outline'
                    }
                    className="text-[11px] font-semibold"
                  >
                    {previewSales <= 0
                      ? 'Draft'
                      : previewCustomerDue === 0
                      ? 'Paid'
                      : previewCustomerPaid > 0
                      ? 'Partial'
                      : 'Unpaid'}
                  </Badge>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Subtotal (Items):</span>
                    <span className="font-semibold text-foreground">৳{previewSales.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Total Cost (Buy + Extra):</span>
                    <span className="font-medium text-foreground">৳{previewTotalCost.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Est. Net Profit:</span>
                    <span className={`font-bold ${previewNetProfit >= 0 ? 'text-primary' : 'text-destructive'}`}>
                      ৳{previewNetProfit.toLocaleString()} ({previewMargin}%)
                    </span>
                  </div>
                </div>

                <div className="border-t border-border pt-2.5 space-y-3">
                  {/* Previous Due Inline Box */}
                  <div className="flex items-center justify-between gap-3">
                    <label className="text-xs font-medium text-muted-foreground shrink-0">Previous Due:</label>
                    <div className="relative w-36">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                        ৳
                      </span>
                      <Input
                        type="number"
                        min={0}
                        placeholder="0"
                        className="h-9 pl-7 pr-2.5 text-right text-xs font-semibold bg-background"
                        value={form.previousDue}
                        onChange={(e) => setForm({ ...form, previousDue: parseNumInput(e.target.value) })}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-primary">Grand Total:</span>
                    <span className="text-base font-extrabold text-primary">৳{previewGrandTotal.toLocaleString()}</span>
                  </div>

                  {/* Cash-in (Customer Paid / Advance) Inline Box */}
                  <div className="flex items-center justify-between gap-3">
                    <label className="text-xs font-bold text-primary shrink-0">Cash-in:</label>
                    <div className="relative w-36">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                        ৳
                      </span>
                      <Input
                        type="number"
                        min={0}
                        placeholder="0"
                        className="h-9 pl-7 pr-2.5 text-right text-xs font-bold bg-background"
                        value={form.customerPaid}
                        onChange={(e) => {
                          const paid = parseNumInput(e.target.value);
                          setForm({
                            ...form,
                            customerPaid: paid,
                            customerAdvance: paid,
                          });
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-border pt-2.5">
                    <span className="text-sm font-bold text-destructive">Remaining Due:</span>
                    <span className="text-base font-extrabold text-destructive">
                      ৳{previewCustomerDue.toLocaleString()}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-0.5">
                    <span>Supplier Payable (AP):</span>
                    <span className="font-semibold text-foreground">৳{previewSupplierPayable.toLocaleString()}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="px-5 py-3.5 border-t border-border bg-muted/30 shrink-0 flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            {/* Print-on-Save Selector (Reference Style) */}
            <div className="flex flex-wrap items-center gap-3 text-xs text-foreground">
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="radio"
                  name="corp-print-mode"
                  className="accent-primary h-3.5 w-3.5"
                  checked={printAfterSave === 'none'}
                  onChange={() => setPrintAfterSave('none')}
                />
                <span>None</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="radio"
                  name="corp-print-mode"
                  className="accent-primary h-3.5 w-3.5"
                  checked={printAfterSave === 'invoice'}
                  onChange={() => setPrintAfterSave('invoice')}
                />
                <span>Print Invoice PDF</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="radio"
                  name="corp-print-mode"
                  className="accent-primary h-3.5 w-3.5"
                  checked={printAfterSave === 'receipt'}
                  onChange={() => setPrintAfterSave('receipt')}
                />
                <span>Print Money Receipt</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button ref={saveBtnRef} onClick={handleSave} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
                {editingOrder ? 'Update Corporate Order' : 'Save Corporate Order'}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Catalog Product Picker Modal */}
      <Dialog open={productPickerOpen} onOpenChange={setProductPickerOpen}>
        <DialogContent className="w-[94vw] max-w-2xl max-h-[82vh] flex flex-col p-0 gap-0 overflow-hidden">
          <DialogHeader className="px-5 py-3.5 border-b border-border bg-muted/30 shrink-0">
            <DialogTitle className="text-base flex items-center gap-2">
              <Package className="h-4 w-4 text-primary" />
              Select Products from Catalog
            </DialogTitle>
            <DialogDescription className="text-xs">
              Click any product or variant to add it directly to the corporate order.
            </DialogDescription>
          </DialogHeader>
          <div className="p-4 border-b border-border shrink-0">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-2.5 top-2.5 text-muted-foreground" />
              <Input
                className="pl-8 h-9 text-xs"
                placeholder="Search products by name or SKU..."
                value={productPickerSearch}
                onChange={(e) => setProductPickerSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-border px-4">
            {products
              .filter(
                (p) =>
                  !productPickerSearch.trim() ||
                  p.name?.toLowerCase().includes(productPickerSearch.toLowerCase()) ||
                  p.sku?.toLowerCase().includes(productPickerSearch.toLowerCase())
              )
              .map((prod) => (
                <div key={prod._id} className="py-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-foreground truncate">{prod.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {prod.sku ? `SKU: ${prod.sku}` : 'No SKU'} • Sell: ৳{Number(prod.salePrice || prod.price || 0).toLocaleString()}
                        {prod.costPrice ? ` • Buy: ৳${Number(prod.costPrice).toLocaleString()}` : ''}
                      </p>
                    </div>
                    {(!prod.variants || prod.variants.length === 0) && (
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 text-xs shrink-0"
                        onClick={() => handleAddCatalogProduct(prod)}
                      >
                        <Plus className="h-3.5 w-3.5 mr-1" /> Add
                      </Button>
                    )}
                  </div>
                  {prod.variants && prod.variants.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {prod.variants.map((v: any) => {
                        const vLabel = [v.color, v.size].filter(Boolean).join(' / ') || 'Variant';
                        const vPrice = Number(v.salePrice || v.price || prod.salePrice || prod.price || 0);
                        return (
                          <Button
                            key={v._id}
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => handleAddCatalogProduct(prod, v)}
                          >
                            <Plus className="h-3 w-3 mr-1" /> {vLabel} (৳{vPrice.toLocaleString()})
                          </Button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
          </div>
          <DialogFooter className="px-5 py-3 border-t border-border bg-muted/30 shrink-0">
            <Button variant="outline" size="sm" onClick={() => setProductPickerOpen(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment History, Receipts & Quick Payment Modal */}
      <Dialog open={historyModalOpen} onOpenChange={setHistoryModalOpen}>
        <DialogContent className="w-[95vw] max-w-3xl max-h-[88vh] flex flex-col p-0 gap-0 overflow-hidden">
          <DialogHeader className="px-5 py-4 border-b border-border bg-muted/30 shrink-0">
            <DialogTitle className="flex items-center justify-between gap-2 text-base pr-6">
              <span className="flex items-center gap-2">
                <History className="h-4 w-4 text-primary" />
                Payment History & Receipts — {historyOrder?.orderCode}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              {historyOrder?.companyName ? `${historyOrder.companyName} — ` : ''}
              {historyOrder?.customerName} ({historyOrder?.customerPhone})
            </DialogDescription>
          </DialogHeader>

          {historyOrder && (
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {/* Summary Strip + Quick PDFs */}
              <div className="grid grid-cols-3 gap-2.5 rounded-xl bg-muted/40 border border-border p-3 text-xs">
                <div>
                  <span className="text-muted-foreground block">Total Sales</span>
                  <span className="text-sm font-bold text-foreground">৳{(historyOrder.totalSales || 0).toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Total Paid</span>
                  <span className="text-sm font-bold text-primary">৳{(historyOrder.customerPaid || 0).toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Remaining Due</span>
                  <span className="text-sm font-bold text-destructive">৳{(historyOrder.customerDue || 0).toLocaleString()}</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => generateCorporateInvoicePdf(historyOrder)}>
                  <Printer className="h-3.5 w-3.5 mr-1" /> Invoice PDF
                </Button>
                <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => generateMoneyReceiptPdf(historyOrder)}>
                  <Receipt className="h-3.5 w-3.5 mr-1" /> Summary Receipt PDF
                </Button>
                <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => generateDeliveryChallanPdf(historyOrder)}>
                  <Truck className="h-3.5 w-3.5 mr-1" /> Delivery Challan PDF
                </Button>
              </div>

              {/* Record New Payment Form */}
              {historyOrder.status !== 'Cancelled' && (
                <div className="rounded-xl border border-border bg-card p-3.5 space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                    <Wallet className="h-3.5 w-3.5" /> Record New Payment
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium">Amount (৳) *</label>
                      <Input
                        type="number"
                        min={1}
                        className="h-8 text-xs"
                        placeholder="0"
                        value={quickPay.amount}
                        onChange={(e) => setQuickPay({ ...quickPay, amount: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium">Receive Account</label>
                      <select
                        className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                        value={quickPay.receiveAccountId}
                        onChange={(e) => setQuickPay({ ...quickPay, receiveAccountId: e.target.value })}
                      >
                        {accounts.map((acc) => (
                          <option key={acc._id} value={acc._id}>
                            {acc.name} ({acc.category})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium">Payment Type</label>
                      <select
                        className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs"
                        value={quickPay.type}
                        onChange={(e) => setQuickPay({ ...quickPay, type: e.target.value })}
                      >
                        <option value="advance">Advance</option>
                        <option value="partial">Partial</option>
                        <option value="final">Final</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium">Reference / Txn ID</label>
                      <Input
                        className="h-8 text-xs"
                        placeholder="Cheque / bKash / Bank Ref"
                        value={quickPay.reference}
                        onChange={(e) => setQuickPay({ ...quickPay, reference: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium">Note</label>
                      <Input
                        className="h-8 text-xs"
                        placeholder="Optional note"
                        value={quickPay.note}
                        onChange={(e) => setQuickPay({ ...quickPay, note: e.target.value })}
                      />
                    </div>
                    <Button size="sm" className="h-8 text-xs" onClick={handleRecordQuickPayment} disabled={paySubmitting}>
                      {paySubmitting && <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />}
                      Record Payment
                    </Button>
                  </div>
                </div>
              )}

              {/* Payment History List */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Recorded Payments ({historyOrder.payments?.length || 0})
                </h4>
                {!historyOrder.payments || historyOrder.payments.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    No payments recorded yet for this corporate order.
                  </div>
                ) : (
                  <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
                    {historyOrder.payments.map((p: any, idx: number) => (
                      <div key={p._id || idx} className="p-3 bg-card flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-primary">{p.receiptCode}</span>
                            <Badge variant="secondary" className="text-[10px] uppercase">{p.type}</Badge>
                            <span className="text-muted-foreground">
                              {p.date ? new Date(p.date).toLocaleDateString() : ''}
                            </span>
                          </div>
                          <div className="text-muted-foreground">
                            Method: <span className="text-foreground font-medium">{p.method}</span>
                            {p.reference ? ` • Ref: ${p.reference}` : ''}
                            {p.note ? ` • ${p.note}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-foreground">৳{Number(p.amount || 0).toLocaleString()}</span>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs px-2"
                            onClick={() => generateMoneyReceiptPdf(historyOrder, p)}
                          >
                            <Receipt className="h-3 w-3 mr-1" /> Receipt PDF
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter className="px-5 py-3 border-t border-border bg-muted/30 shrink-0">
            <Button variant="outline" size="sm" onClick={() => setHistoryModalOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
