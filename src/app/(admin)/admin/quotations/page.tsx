'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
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
import { FileSpreadsheet, RefreshCw, Loader2, ArrowRightCircle, Mail, MessageCircle, FileText } from 'lucide-react';
import { toast } from 'sonner';
import Swal from 'sweetalert2';
import { generateQuotationPdf } from '@/lib/corporateOrderPdf';

const Q_STATUSES = ['Pending', 'Reviewed', 'Quoted', 'Approved', 'Converted', 'Rejected'] as const;

export default function AdminQuotationsPage() {
  const [loading, setLoading] = useState(true);
  const [quotations, setQuotations] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');

  const fetchQuotations = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/quotations?status=${statusFilter}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setQuotations(data.quotations || []);
      }
    } catch {
      toast.error('Failed to load quotations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQuotations();
  }, [statusFilter]);

  const handleUpdate = async (q: any, nextStatus: string, quotedAmount?: number) => {
    try {
      const res = await fetch('/api/admin/quotations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quotationId: q._id,
          status: nextStatus,
          ...(quotedAmount !== undefined ? { quotedAmount } : {}),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(`Quotation ${q.quotationCode} updated to ${nextStatus}`);
        fetchQuotations();
      } else {
        toast.error(data.error || 'Update failed');
      }
    } catch {
      toast.error('Network error');
    }
  };

  const handleConvertToOrder = async (q: any) => {
    const confirm = await Swal.fire({
      title: `Convert ${q.quotationCode} to Corporate Order?`,
      text: `Creates a new Corporate Order for ${q.customerName} (${q.companyName || 'Individual'}) with all requested items.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Convert to Order',
    });
    if (!confirm.isConfirmed) return;

    try {
      const res = await fetch('/api/admin/corporate-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quotationId: q._id,
          quotationCode: q.quotationCode,
          customerName: q.customerName,
          companyName: q.companyName,
          customerPhone: q.phone,
          customerEmail: q.email,
          customerAddress: q.address,
          status: 'Confirmed',
          items: (q.items || []).map((i: any) => ({
            productId: i.productId || null,
            productName: i.productName,
            quantity: i.quantity || 1,
            purchasePrice: 0,
            sellingPrice: i.targetUnitPrice || 0,
          })),
          notes: `Converted from RFQ ${q.quotationCode}. ${q.message || ''}`,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(`Converted to Corporate Order ${data.order.orderCode}!`);
        fetchQuotations();
      } else {
        toast.error(data.error || 'Conversion failed');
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
            <FileSpreadsheet className="h-6 w-6 text-primary" />
            Customer Quotations (RFQ)
          </h2>
          <p className="text-xs md:text-sm text-muted-foreground">
            Track unique Quotation IDs, send WhatsApp/Email responses, and convert approved quotations directly into Corporate Orders
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={fetchQuotations}>
          <RefreshCw className="h-4 w-4 mr-1" />
          Refresh
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(['all', ...Q_STATUSES] as const).map((s) => (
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

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : quotations.length === 0 ? (
            <div className="text-center py-12 text-sm text-muted-foreground">
              No quotation requests yet.
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="md:hidden p-3 space-y-3">
                {quotations.map((q) => {
                  const cleanPhone = String(q.phone || '').replace(/\D/g, '');
                  const waPhone = cleanPhone.startsWith('01') ? `88${cleanPhone}` : cleanPhone;
                  return (
                    <div key={q._id} className="rounded-xl border border-border bg-card p-3.5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono font-bold text-primary text-sm">{q.quotationCode}</div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(q.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <Badge variant="secondary" className="text-xs">{q.status}</Badge>
                          {q.convertedOrderCode && (
                            <Badge variant="outline" className="text-[10px]">
                              Order: {q.convertedOrderCode}
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1 text-xs">
                        <div className="font-semibold text-sm text-foreground">{q.customerName}</div>
                        {q.companyName && <div className="text-muted-foreground">{q.companyName}</div>}
                        <div className="text-foreground">{q.phone}</div>
                        {q.email && <div className="text-muted-foreground break-all">{q.email}</div>}
                      </div>

                      <div className="rounded-lg bg-muted/40 p-2.5 text-xs space-y-1">
                        <div className="text-[11px] font-medium text-muted-foreground">Requested Items</div>
                        {(q.items || []).map((it: any, idx: number) => (
                          <div key={idx} className="text-foreground">
                            • {it.productName} × {it.quantity}
                            {it.customizationNote ? ` (${it.customizationNote})` : ''}
                          </div>
                        ))}
                        {q.message && <div className="text-muted-foreground mt-1 italic">{q.message}</div>}
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <div className="text-muted-foreground mb-1">Quoted Amount</div>
                          <Input
                            type="number"
                            className="w-full h-8 text-xs"
                            defaultValue={q.quotedAmount || ''}
                            placeholder="৳ Amount"
                            onBlur={(e) => {
                              const val = Number(e.target.value);
                              if (!isNaN(val) && val > 0 && val !== q.quotedAmount) {
                                handleUpdate(q, q.status === 'Pending' ? 'Quoted' : q.status, val);
                              }
                            }}
                          />
                        </div>
                        <div>
                          <div className="text-muted-foreground mb-1">Status</div>
                          <select
                            className="w-full h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground"
                            value={q.status}
                            onChange={(e) => handleUpdate(q, e.target.value)}
                          >
                            {Q_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        {waPhone && (
                          <Button size="sm" variant="outline" className="h-8 text-xs" asChild>
                            <a
                              href={`https://wa.me/${waPhone}?text=${encodeURIComponent(
                                `Hello ${q.customerName}, regarding your MAGPIE Quotation ${q.quotationCode}...`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="WhatsApp Customer"
                            >
                              <MessageCircle className="h-3.5 w-3.5 mr-1" /> WhatsApp
                            </a>
                          </Button>
                        )}
                        {q.email && (
                          <Button size="sm" variant="outline" className="h-8 text-xs" asChild>
                            <a
                              href={`mailto:${q.email}?subject=${encodeURIComponent(
                                `MAGPIE Quotation ${q.quotationCode}`
                              )}`}
                              title="Email Customer"
                            >
                              <Mail className="h-3.5 w-3.5 mr-1" /> Email
                            </a>
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={() => generateQuotationPdf(q)}
                          title="Generate Quotation PDF"
                        >
                          <FileText className="h-3.5 w-3.5 mr-1" /> PDF
                        </Button>
                        {q.status !== 'Converted' && (
                          <Button
                            size="sm"
                            className="h-8 text-xs flex-1"
                            onClick={() => handleConvertToOrder(q)}
                          >
                            <ArrowRightCircle className="h-3.5 w-3.5 mr-1" />
                            Convert
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Quotation ID / Date</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Requested Items</TableHead>
                      <TableHead>Quoted Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {quotations.map((q) => {
                      const cleanPhone = String(q.phone || '').replace(/\D/g, '');
                      const waPhone = cleanPhone.startsWith('01') ? `88${cleanPhone}` : cleanPhone;
                      return (
                        <TableRow key={q._id}>
                          <TableCell className="text-xs">
                            <div className="font-mono font-bold text-primary">{q.quotationCode}</div>
                            <div className="text-muted-foreground">
                              {new Date(q.createdAt).toLocaleDateString()}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs">
                            <div className="font-semibold text-sm">{q.customerName}</div>
                            {q.companyName && <div className="text-muted-foreground">{q.companyName}</div>}
                            <div>{q.phone}</div>
                            {q.email && <div className="text-muted-foreground">{q.email}</div>}
                          </TableCell>
                          <TableCell className="text-xs max-w-[260px]">
                            {(q.items || []).map((it: any, idx: number) => (
                              <div key={idx}>
                                • {it.productName} × {it.quantity}
                                {it.customizationNote ? ` (${it.customizationNote})` : ''}
                              </div>
                            ))}
                            {q.message && <div className="text-muted-foreground mt-1 italic">{q.message}</div>}
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              className="w-28 h-8 text-xs"
                              defaultValue={q.quotedAmount || ''}
                              placeholder="৳ Amount"
                              onBlur={(e) => {
                                const val = Number(e.target.value);
                                if (!isNaN(val) && val > 0 && val !== q.quotedAmount) {
                                  handleUpdate(q, q.status === 'Pending' ? 'Quoted' : q.status, val);
                                }
                              }}
                            />
                          </TableCell>
                          <TableCell>
                            <select
                              className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                              value={q.status}
                              onChange={(e) => handleUpdate(q, e.target.value)}
                            >
                              {Q_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                            {q.convertedOrderCode && (
                              <div className="mt-1">
                                <Badge variant="secondary" className="text-[10px]">
                                  Order: {q.convertedOrderCode}
                                </Badge>
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              {waPhone && (
                                <Button size="icon" variant="outline" className="h-8 w-8" asChild>
                                  <a
                                    href={`https://wa.me/${waPhone}?text=${encodeURIComponent(
                                      `Hello ${q.customerName}, regarding your MAGPIE Quotation ${q.quotationCode}...`
                                    )}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="WhatsApp Customer"
                                  >
                                    <MessageCircle className="h-4 w-4" />
                                  </a>
                                </Button>
                              )}
                              {q.email && (
                                <Button size="icon" variant="outline" className="h-8 w-8" asChild>
                                  <a
                                    href={`mailto:${q.email}?subject=${encodeURIComponent(
                                      `MAGPIE Quotation ${q.quotationCode}`
                                    )}`}
                                    title="Email Customer"
                                  >
                                    <Mail className="h-4 w-4" />
                                  </a>
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 text-xs"
                                onClick={() => generateQuotationPdf(q)}
                                title="Generate Quotation PDF"
                              >
                                <FileText className="h-3.5 w-3.5 mr-1" /> PDF
                              </Button>
                              {q.status !== 'Converted' && (
                                <Button
                                  size="sm"
                                  className="h-8 text-xs"
                                  onClick={() => handleConvertToOrder(q)}
                                >
                                  <ArrowRightCircle className="h-3.5 w-3.5 mr-1" />
                                  Convert
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
