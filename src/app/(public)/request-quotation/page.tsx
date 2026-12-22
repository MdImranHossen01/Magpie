'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useSettings } from '@/components/SettingsProvider';
import {
  FileText,
  Plus,
  Trash2,
  Send,
  Search,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Mail,
} from 'lucide-react';
import { toast } from 'sonner';

function RequestQuotationContent() {
  const searchParams = useSearchParams();
  const initialProduct = searchParams.get('product') || '';
  const settings = useSettings();

  const [submitting, setSubmitting] = useState(false);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  const [form, setForm] = useState({
    customerName: '',
    companyName: '',
    phone: '',
    email: '',
    address: '',
    expectedDeliveryDate: '',
    message: '',
    items: [
      {
        productName: initialProduct,
        quantity: 50,
        customizationNote: '',
      },
    ],
  });

  // Track existing quotation by Unique ID
  const [trackCode, setTrackCode] = useState('');
  const [tracking, setTracking] = useState(false);
  const [trackedQuote, setTrackedQuote] = useState<any>(null);

  // Live product auto-suggestion state (with client-side query cache to avoid duplicate API calls)
  const [activeRowIdx, setActiveRowIdx] = useState<number | null>(null);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const searchAbortRef = useRef<AbortController | null>(null);
  const suggestionCacheRef = useRef<Map<string, any[]>>(new Map());

  const activeQuery =
    activeRowIdx !== null ? (form.items[activeRowIdx]?.productName || '').trim() : '';

  useEffect(() => {
    if (activeRowIdx === null) {
      setSuggestions([]);
      return;
    }

    const cacheKey = activeQuery.toLowerCase();
    const cached = suggestionCacheRef.current.get(cacheKey);
    if (cached) {
      setSuggestions(cached);
      setLoadingSuggestions(false);
      return;
    }

    const timer = setTimeout(async () => {
      searchAbortRef.current?.abort();
      const controller = new AbortController();
      searchAbortRef.current = controller;
      setLoadingSuggestions(true);
      try {
        const params = new URLSearchParams({ limit: '8' });
        if (activeQuery) params.set('search', activeQuery);
        const res = await fetch(`/api/products?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = await res.json();
        const list = Array.isArray(data.products) ? data.products : [];
        suggestionCacheRef.current.set(cacheKey, list);
        setSuggestions(list);
      } catch (err: any) {
        if (err?.name !== 'AbortError') setSuggestions([]);
      } finally {
        setLoadingSuggestions(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [activeRowIdx, activeQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerName.trim() || !form.phone.trim()) {
      toast.error('Please enter your name and phone number');
      return;
    }
    const validItems = form.items.filter((i) => i.productName.trim());
    if (validItems.length === 0) {
      toast.error('Please specify at least one product');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/quotations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, items: validItems }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSubmittedCode(data.quotationCode);
        toast.success(`Quotation request submitted! ID: ${data.quotationCode}`);
      } else {
        toast.error(data.error || 'Failed to submit quotation');
      }
    } catch {
      toast.error('Network error submitting quotation');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async () => {
    if (!trackCode.trim()) {
      toast.error('Enter your Quotation ID');
      return;
    }
    setTracking(true);
    setTrackedQuote(null);
    try {
      const res = await fetch(`/api/quotations?code=${encodeURIComponent(trackCode.trim())}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setTrackedQuote(data.quotation);
      } else {
        toast.error(data.error || 'Quotation not found');
      }
    } catch {
      toast.error('Network error');
    } finally {
      setTracking(false);
    }
  };

  const whatsappNum = String(settings?.socialLinks?.whatsapp || settings?.contact?.phone || '').replace(
    /\D/g,
    ''
  );
  const contactEmail = settings?.contact?.email || '';

  return (
    <div className="container mx-auto px-4 py-10 max-w-5xl space-y-8">
      <div className="text-center space-y-2 max-w-2xl mx-auto">
        <Badge variant="secondary" className="px-3 py-1">
          <FileText className="h-3.5 w-3.5 mr-1.5" />
          Corporate Bulk & Custom Orders
        </Badge>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground">
          Request a Quotation
        </h1>
        <p className="text-sm md:text-base text-muted-foreground">
          Submit your corporate gift requirements to receive a unique Quotation ID, fast pricing, and real-time status tracking.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* RFQ Form */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Quotation Details</CardTitle>
            <CardDescription>Fill out the form below and our team will respond promptly.</CardDescription>
          </CardHeader>
          <CardContent>
            {submittedCode ? (
              <div className="py-8 text-center space-y-4">
                <CheckCircle2 className="h-12 w-12 text-primary mx-auto" />
                <div className="space-y-1">
                  <h3 className="text-xl font-bold">Quotation Request Received!</h3>
                  <p className="text-sm text-muted-foreground">
                    Your unique Quotation Tracking ID is:
                  </p>
                  <div className="inline-block px-4 py-2 rounded-lg bg-primary/10 text-primary font-mono font-bold text-lg">
                    {submittedCode}
                  </div>
                </div>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  {whatsappNum && (
                    <Button asChild variant="default">
                      <a
                        href={`https://wa.me/${whatsappNum.startsWith('01') ? `88${whatsappNum}` : whatsappNum}?text=${encodeURIComponent(
                          `Hello! I just submitted Quotation Request ${submittedCode} on your website.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle className="h-4 w-4 mr-1.5" />
                        Chat on WhatsApp
                      </a>
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    onClick={() => {
                      setTrackCode(submittedCode);
                      setSubmittedCode(null);
                    }}
                  >
                    Submit Another Request
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium">Your Name *</label>
                    <Input
                      required
                      value={form.customerName}
                      onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                      placeholder="Full name"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium">Company / Organization</label>
                    <Input
                      value={form.companyName}
                      onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                      placeholder="Company name"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium">Phone / WhatsApp *</label>
                    <Input
                      required
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder="01XXXXXXXXX"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium">Email</label>
                    <Input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="you@company.com"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium">Delivery Address</label>
                    <Input
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      placeholder="City / Office address"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium">Expected Delivery Date</label>
                    <Input
                      type="date"
                      value={form.expectedDeliveryDate}
                      onChange={(e) => setForm({ ...form, expectedDeliveryDate: e.target.value })}
                    />
                  </div>
                </div>

                {/* Requested Products */}
                <div className="space-y-2 border border-border rounded-lg p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Requested Products *</span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setForm({
                          ...form,
                          items: [
                            ...form.items,
                            { productName: '', quantity: 50, customizationNote: '' },
                          ],
                        })
                      }
                    >
                      <Plus className="h-3.5 w-3.5 mr-1" />
                      Add Item
                    </Button>
                  </div>
                  {form.items.map((it, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-5 relative">
                        <Input
                          className="text-xs"
                          placeholder="Search or type product name..."
                          value={it.productName}
                          autoComplete="off"
                          onFocus={() => setActiveRowIdx(idx)}
                          onBlur={() => setTimeout(() => setActiveRowIdx((cur) => (cur === idx ? null : cur)), 150)}
                          onChange={(e) => {
                            const next = [...form.items];
                            next[idx] = { ...next[idx], productName: e.target.value };
                            setForm({ ...form, items: next });
                            setActiveRowIdx(idx);
                          }}
                        />
                        {activeRowIdx === idx && (loadingSuggestions || suggestions.length > 0) && (
                          <div className="absolute left-0 right-0 top-full mt-1 z-50 rounded-lg border border-border bg-popover text-popover-foreground shadow-lg max-h-60 overflow-y-auto">
                            {loadingSuggestions ? (
                              <div className="flex items-center gap-2 px-3 py-2.5 text-xs text-muted-foreground">
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                                Searching products...
                              </div>
                            ) : (
                              suggestions.map((prod: any) => {
                                const displayPrice = prod.salePrice && prod.salePrice > 0 && prod.salePrice < prod.price
                                  ? prod.salePrice
                                  : prod.price;
                                return (
                                  <button
                                    key={prod._id}
                                    type="button"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      const next = [...form.items];
                                      next[idx] = { ...next[idx], productName: prod.name };
                                      setForm({ ...form, items: next });
                                      setActiveRowIdx(null);
                                    }}
                                    className="w-full flex items-center gap-2.5 px-2.5 py-2 text-left hover:bg-accent transition-colors border-b border-border/40 last:border-b-0 cursor-pointer"
                                  >
                                    {prod.images?.[0] ? (
                                      <img
                                        src={prod.images[0]}
                                        alt={prod.name}
                                        className="h-8 w-8 rounded object-cover border border-border shrink-0"
                                      />
                                    ) : (
                                      <div className="h-8 w-8 rounded bg-muted shrink-0" />
                                    )}
                                    <div className="min-w-0 flex-1">
                                      <div className="text-xs font-medium text-foreground line-clamp-1">
                                        {prod.name}
                                      </div>
                                      <div className="text-[10px] text-muted-foreground flex items-center gap-2">
                                        {displayPrice ? (
                                          <span className="font-semibold text-primary">
                                            ৳{Math.round(displayPrice).toLocaleString()}
                                          </span>
                                        ) : null}
                                        {prod.sku && <span className="font-mono">{prod.sku}</span>}
                                      </div>
                                    </div>
                                  </button>
                                );
                              })
                            )}
                          </div>
                        )}
                      </div>
                      <Input
                        type="number"
                        min={1}
                        className="col-span-2 text-xs"
                        placeholder="Qty"
                        value={it.quantity}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx].quantity = Number(e.target.value);
                          setForm({ ...form, items: next });
                        }}
                      />
                      <Input
                        className="col-span-4 text-xs"
                        placeholder="Logo / Print note"
                        value={it.customizationNote}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx].customizationNote = e.target.value;
                          setForm({ ...form, items: next });
                        }}
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="col-span-1"
                        onClick={() => {
                          if (form.items.length <= 1) return;
                          setForm({ ...form, items: form.items.filter((_, i) => i !== idx) });
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="text-xs font-medium">Additional Notes / Branding Requirements</label>
                  <textarea
                    className="w-full min-h-[85px] rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder="Share packaging preference, branding colors, budget range, etc."
                  />
                </div>

                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4 mr-2" />
                  )}
                  Submit Quotation Request
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Track Quotation + Direct Contact */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Track Quotation Status</CardTitle>
              <CardDescription className="text-xs">
                Enter your unique Quotation ID (e.g. QTN-2026-...)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input
                  value={trackCode}
                  onChange={(e) => setTrackCode(e.target.value)}
                  placeholder="QTN-2026-XXXX"
                  onKeyDown={(e) => e.key === 'Enter' && handleTrack()}
                />
                <Button onClick={handleTrack} disabled={tracking} size="icon">
                  {tracking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                </Button>
              </div>
              {trackedQuote && (
                <div className="border border-border rounded-lg p-3 space-y-2 text-xs bg-muted/30">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold">{trackedQuote.quotationCode}</span>
                    <Badge>{trackedQuote.status}</Badge>
                  </div>
                  <div className="font-medium">{trackedQuote.customerName}</div>
                  {trackedQuote.quotedAmount > 0 && (
                    <div className="font-semibold text-primary">
                      Quoted Total: ৳{Number(trackedQuote.quotedAmount).toLocaleString()}
                    </div>
                  )}
                  {trackedQuote.convertedOrderCode && (
                    <div className="text-muted-foreground">
                      Order Code: {trackedQuote.convertedOrderCode}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Direct Corporate Desk</CardTitle>
              <CardDescription className="text-xs">
                Prefer instant discussion on WhatsApp or Email?
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {whatsappNum && (
                <Button asChild variant="outline" className="w-full justify-start">
                  <a
                    href={`https://wa.me/${whatsappNum.startsWith('01') ? `88${whatsappNum}` : whatsappNum}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="h-4 w-4 mr-2 text-primary" />
                    WhatsApp Us Directly
                  </a>
                </Button>
              )}
              {contactEmail && (
                <Button asChild variant="outline" className="w-full justify-start">
                  <a href={`mailto:${contactEmail}`}>
                    <Mail className="h-4 w-4 mr-2 text-primary" />
                    {contactEmail}
                  </a>
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function RequestQuotationPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-20">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      }
    >
      <RequestQuotationContent />
    </Suspense>
  );
}
