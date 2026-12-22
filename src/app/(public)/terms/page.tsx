import { Metadata } from 'next';
import Link from 'next/link';
import connectToDatabase from '@/lib/db';
import GlobalSettings from '@/models/GlobalSettings';
import { Separator } from '@/components/ui/separator';
import {
  FileText,
  Scale,
  Palette,
  Truck,
  CreditCard,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  Ban,
  HelpCircle,
  ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: `Terms & Conditions | ${process.env.NEXT_PUBLIC_STORE_NAME || 'MAGPIE'}`,
  description:
    'Terms and conditions governing corporate gift orders, custom logo branding, quotations, payments, and deliveries at MAGPIE.',
};

async function getSettings() {
  try {
    await connectToDatabase();
    const settings = await GlobalSettings.findOne().sort({ updatedAt: -1 }).lean();
    if (!settings) {
      return {
        brandName: process.env.NEXT_PUBLIC_STORE_NAME || 'MAGPIE',
        contact: {
          email: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || '',
          phone: '+880 1234-567890',
          address: 'Dhaka, Bangladesh',
        },
      };
    }
    return JSON.parse(JSON.stringify(settings));
  } catch (error) {
    console.error('Error fetching settings for terms page:', error);
    return {
      brandName: process.env.NEXT_PUBLIC_STORE_NAME || 'MAGPIE',
      contact: {
        email: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || '',
        phone: '+880 1234-567890',
        address: 'Dhaka, Bangladesh',
      },
    };
  }
}

export default async function TermsPage() {
  const settings = await getSettings();
  const brandName = settings?.brandName || process.env.NEXT_PUBLIC_STORE_NAME || 'MAGPIE';
  const contactEmail = settings?.contact?.email || '';
  const contactPhone = settings?.contact?.phone || '+880 1234-567890';
  const effectiveDate = 'December 2026';

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* ── 1. Hero Header ── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-background to-background py-16 md:py-24 border-b border-border/60">
        <div className="absolute top-0 right-1/4 -mt-20 h-96 w-96 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
        <div className="container mx-auto px-4 max-w-4xl text-center relative z-10 space-y-4">
          <div className="inline-flex items-center gap-2 bg-primary/10 text-primary border border-primary/20 px-3.5 py-1.5 rounded-full text-xs font-bold tracking-wide">
            <Scale className="h-4 w-4" />
            Commercial Terms &amp; Service Agreement
          </div>
          <h1 className="text-4xl md:text-5xl font-black tracking-tight text-foreground">
            Terms &amp; <span className="text-primary">Conditions</span>
          </h1>
          <p className="text-muted-foreground text-base md:text-lg max-w-2xl mx-auto leading-relaxed">
            Welcome to <strong className="text-foreground">{brandName}</strong>. These terms govern all quotations, custom-branded corporate gift orders, online purchases, payments, and deliveries made through our platform.
          </p>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest pt-2">
            Effective Date: {effectiveDate}
          </p>
        </div>
      </section>

      {/* ── 2. Quick Links ── */}
      <section className="py-8 bg-card/50 border-b border-border/60">
        <div className="container mx-auto px-4 max-w-4xl">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">
            Key Sections:
          </p>
          <div className="flex flex-wrap gap-2 text-xs">
            <a href="#scope" className="px-3 py-1.5 rounded-lg bg-muted hover:bg-primary/10 hover:text-primary transition-colors">1. Scope of Services</a>
            <a href="#quotations" className="px-3 py-1.5 rounded-lg bg-muted hover:bg-primary/10 hover:text-primary transition-colors">2. Quotations &amp; MOQ</a>
            <a href="#branding" className="px-3 py-1.5 rounded-lg bg-muted hover:bg-primary/10 hover:text-primary transition-colors">3. Artwork &amp; Customization</a>
            <a href="#payments" className="px-3 py-1.5 rounded-lg bg-muted hover:bg-primary/10 hover:text-primary transition-colors">4. Payments, VAT &amp; Billing</a>
            <a href="#delivery" className="px-3 py-1.5 rounded-lg bg-muted hover:bg-primary/10 hover:text-primary transition-colors">5. Production &amp; Delivery</a>
            <a href="#cancellations" className="px-3 py-1.5 rounded-lg bg-muted hover:bg-primary/10 hover:text-primary transition-colors">6. Cancellations &amp; Returns</a>
            <a href="#ip" className="px-3 py-1.5 rounded-lg bg-muted hover:bg-primary/10 hover:text-primary transition-colors">7. Intellectual Property</a>
            <a href="#liability" className="px-3 py-1.5 rounded-lg bg-muted hover:bg-primary/10 hover:text-primary transition-colors">8. Limitation of Liability</a>
          </div>
        </div>
      </section>

      {/* ── 3. Content ── */}
      <section className="py-12 md:py-20">
        <div className="container mx-auto px-4 max-w-4xl space-y-12">
          {/* 1. Scope */}
          <div id="scope" className="space-y-4 scroll-mt-20">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <FileText className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">1. Scope of Services</h2>
            </div>
            <p className="text-muted-foreground leading-relaxed text-sm md:text-base">
              {brandName} supplies corporate gift items, executive gift sets, promotional merchandise, custom packaging, and branded business essentials across Bangladesh. By requesting a quotation, placing a corporate work order, or ordering directly through our website, you agree to these terms and conditions.
            </p>
            <div className="p-4 rounded-xl bg-card border border-border/80 text-sm text-muted-foreground space-y-2">
              <p className="font-semibold text-foreground flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-primary" /> Order Channels
              </p>
              <p>
                Orders may be placed via formal B2B Quotations / Purchase Orders (PO) or directly through our online storefront checkout for ready-to-ship items.
              </p>
            </div>
          </div>

          <Separator />

          {/* 2. Quotations & MOQ */}
          <div id="quotations" className="space-y-4 scroll-mt-20">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">2. Quotations, Pricing &amp; MOQ</h2>
            </div>
            <ul className="space-y-2 text-sm md:text-base text-muted-foreground list-disc list-inside leading-relaxed">
              <li>Formal PDF quotations issued by {brandName} remain valid for <strong>15 days</strong> unless otherwise stated on the quotation document.</li>
              <li>Tiered bulk pricing depends on order quantity, branding technique (engraving, UV print, embossing, screen print), and custom packaging requirements.</li>
              <li>Standard minimum order quantities (MOQ) apply to customized items (typically 25 units for standard catalog products and 50–100+ units for bespoke packaging).</li>
              <li>All prices are quoted in Bangladeshi Taka (BDT). Applicable VAT/AIT is specified separately on quotations and official invoices.</li>
            </ul>
          </div>

          <Separator />

          {/* 3. Artwork & Customization */}
          <div id="branding" className="space-y-4 scroll-mt-20">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <Palette className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">3. Artwork, Mockups &amp; Sample Approval</h2>
            </div>
            <p className="text-muted-foreground leading-relaxed text-sm md:text-base">
              For all logo-branded orders, {brandName} provides a digital proof/mockup (and physical sample where applicable) prior to bulk production.
            </p>
            <ul className="space-y-2 text-sm md:text-base text-muted-foreground list-disc list-inside leading-relaxed">
              <li>Clients are responsible for supplying vector logo files (AI, EPS, SVG, or high-resolution PDF/PNG) and verifying spelling, color codes, and placement on the mockup.</li>
              <li>Bulk production begins only after formal written/email approval of the mockup or sample.</li>
              <li>Minor variations in color shade or material grain across natural leather, wood, or coated metal surfaces are inherent to manufacturing and within standard industry tolerance.</li>
            </ul>
          </div>

          <Separator />

          {/* 4. Payments */}
          <div id="payments" className="space-y-4 scroll-mt-20">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <CreditCard className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">4. Payments, Invoices &amp; Corporate Billing</h2>
            </div>
            <ul className="space-y-2 text-sm md:text-base text-muted-foreground list-disc list-inside leading-relaxed">
              <li><strong>Bulk / Custom Orders:</strong> Typically require a 50% advance payment upon order confirmation and artwork approval, with the remaining balance payable upon delivery (or as agreed in a corporate credit/PO agreement).</li>
              <li><strong>Online Storefront Orders:</strong> Payable via Cash on Delivery (COD), bank transfer, bKash, Nagad, or approved online payment gateways.</li>
              <li>{brandName} issues official Invoices, Money Receipts, Delivery Challans, and VAT/Mushak documentation as required for corporate compliance.</li>
            </ul>
          </div>

          <Separator />

          {/* 5. Production & Delivery */}
          <div id="delivery" className="space-y-4 scroll-mt-20">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <Truck className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">5. Production Lead Time &amp; Delivery</h2>
            </div>
            <ul className="space-y-2 text-sm md:text-base text-muted-foreground list-disc list-inside leading-relaxed">
              <li>Standard production and delivery lead time is <strong>5 to 10 working days</strong> from artwork approval and advance payment receipt.</li>
              <li>Partial deliveries may be scheduled for large multi-batch corporate orders upon mutual agreement.</li>
              <li>Nationwide delivery is available across Dhaka and all 64 districts via our logistics team or partner couriers. Risk of loss passes upon signed Delivery Challan receipt at the designated delivery address.</li>
            </ul>
          </div>

          <Separator />

          {/* 6. Cancellations & Returns */}
          <div id="cancellations" className="space-y-4 scroll-mt-20">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <RefreshCw className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">6. Cancellations, Replacements &amp; Refunds</h2>
            </div>
            <ul className="space-y-2 text-sm md:text-base text-muted-foreground list-disc list-inside leading-relaxed">
              <li><strong>Custom-Branded Items:</strong> Once artwork is approved and branding/production has commenced, custom-imprinted orders cannot be cancelled or refunded unless items arrive damaged or materially different from the approved sample.</li>
              <li><strong>Defective or Damaged Units:</strong> Any transit damage, printing defect, or quantity discrepancy must be reported within <strong>48 hours</strong> of delivery with photo/video evidence for prompt replacement or credit adjustment.</li>
              <li><strong>Non-Customized Stock Items:</strong> Unused, unopened stock items may be returned or exchanged within 7 days of delivery subject to inspection.</li>
            </ul>
          </div>

          <Separator />

          {/* 7. Intellectual Property */}
          <div id="ip" className="space-y-4 scroll-mt-20">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <Ban className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">7. Client Logos &amp; Intellectual Property</h2>
            </div>
            <p className="text-muted-foreground leading-relaxed text-sm md:text-base">
              Clients confirm they hold the legal right to use any trademarks, logos, or designs submitted to {brandName} for customization. All brand marks remain the exclusive property of their respective owners and are used solely to fulfill the client&apos;s authorized order.
            </p>
          </div>

          <Separator />

          {/* 8. Liability */}
          <div id="liability" className="space-y-4 scroll-mt-20">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">8. Limitation of Liability &amp; Governing Law</h2>
            </div>
            <p className="text-muted-foreground leading-relaxed text-sm md:text-base">
              {brandName} shall not be liable for indirect or consequential losses resulting from force majeure events, customs delays, or courier disruptions beyond reasonable control. Maximum liability for any order is limited to the invoice value of the affected items. These terms are governed by the laws of Bangladesh.
            </p>
          </div>

          {/* Contact Box */}
          <div className="p-6 rounded-2xl bg-card border border-border/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="font-bold text-foreground flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-primary" /> Questions about our Terms?
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Reach out to {brandName} at {contactPhone}
                {contactEmail ? ` or ${contactEmail}` : ''}.
              </p>
            </div>
            <Button asChild className="rounded-xl shrink-0">
              <Link href="/contact">
                Contact Us <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
