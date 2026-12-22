import { Metadata } from 'next';
import Link from 'next/link';
import connectToDatabase from '@/lib/db';
import GlobalSettings from '@/models/GlobalSettings';
import { Separator } from '@/components/ui/separator';
import {
  ShieldCheck,
  Lock,
  Eye,
  CreditCard,
  Truck,
  Database,
  UserCheck,
  HelpCircle,
  FileLock2,
  Bell,
  ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: `Privacy Policy | ${process.env.NEXT_PUBLIC_STORE_NAME || 'MAGPIE'}`,
  description:
    'Learn how MAGPIE collects, protects, and manages corporate client data, artwork files, quotation records, and order information.',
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
    console.error('Error fetching settings for privacy page:', error);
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

export default async function PrivacyPage() {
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
            <ShieldCheck className="h-4 w-4" />
            Data Protection &amp; Confidentiality
          </div>
          <h1 className="text-4xl md:text-5xl font-black tracking-tight text-foreground">
            Privacy <span className="text-primary">Policy</span>
          </h1>
          <p className="text-muted-foreground text-base md:text-lg max-w-2xl mx-auto leading-relaxed">
            Your trust and corporate confidentiality are our top priorities. Learn how <strong className="text-foreground">{brandName}</strong> collects, uses, and safeguards your personal, business, and artwork data.
          </p>
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest pt-2">
            Last Updated: {effectiveDate}
          </p>
        </div>
      </section>

      {/* ── 2. Content Section ── */}
      <section className="py-12 md:py-20">
        <div className="container mx-auto px-4 max-w-4xl space-y-12">
          {/* 1. Commitment */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <Database className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">1. Overview &amp; Confidentiality</h2>
            </div>
            <p className="text-muted-foreground leading-relaxed text-sm md:text-base">
              This Privacy Policy explains how {brandName} handles information provided by corporate clients, procurement officers, and individual buyers when requesting quotations, submitting brand artwork, placing bulk or online orders, or contacting our support team.
            </p>
            <div className="p-5 rounded-2xl bg-card border border-primary/20 space-y-2">
              <h4 className="font-bold text-foreground text-sm flex items-center gap-2">
                <FileLock2 className="h-4 w-4 text-primary" /> Corporate Artwork &amp; Pricing Confidentiality
              </h4>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                All company logos, brand guidelines, custom design files, negotiated B2B quotation prices, and purchase order documents are kept strictly confidential and are never shared with unrelated third parties.
              </p>
            </div>
          </div>

          <Separator />

          {/* 2. Information We Collect */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <Eye className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">2. Information We Collect</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="p-4 rounded-xl bg-card border border-border space-y-2">
                <h4 className="font-bold text-foreground flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-primary" /> Client &amp; Contact Information
                </h4>
                <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                  <li>Full name, designation, and company name</li>
                  <li>Business email address and phone / WhatsApp number</li>
                  <li>Office, billing, and multi-location delivery addresses</li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-card border border-border space-y-2">
                <h4 className="font-bold text-foreground flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-primary" /> Order, Quotation &amp; Billing Data
                </h4>
                <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                  <li>Quotation requests (RFQ), PO numbers, and order history</li>
                  <li>Payment confirmations, bank/MFS transaction references</li>
                  <li>Invoices, Money Receipts, Delivery Challans, and VAT details</li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-card border border-border space-y-2">
                <h4 className="font-bold text-foreground flex items-center gap-2">
                  <FileLock2 className="h-4 w-4 text-primary" /> Branding &amp; Design Files
                </h4>
                <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                  <li>Company logos, vector artwork, and custom packaging references</li>
                  <li>Approved digital mockups and customization instructions</li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-card border border-border space-y-2">
                <h4 className="font-bold text-foreground flex items-center gap-2">
                  <Bell className="h-4 w-4 text-primary" /> Technical &amp; Security Data
                </h4>
                <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                  <li>Authentication session cookies for account dashboard access</li>
                  <li>Spam &amp; bot protection signals on quotation/contact forms</li>
                  <li>Basic site analytics to improve catalog browsing experience</li>
                </ul>
              </div>
            </div>
          </div>

          <Separator />

          {/* 3. How We Use Information */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <Truck className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">3. How We Use Your Information</h2>
            </div>
            <ul className="space-y-2 text-sm md:text-base text-muted-foreground list-disc list-inside leading-relaxed">
              <li>Prepare formal PDF quotations, digital mockups, and physical product samples.</li>
              <li>Process, customize, quality-check, and deliver your corporate or retail orders.</li>
              <li>Coordinate parcel dispatch with trusted delivery and courier partners (sharing only necessary recipient name, address, and phone number).</li>
              <li>Generate official Invoices, Delivery Challans, Money Receipts, and statutory VAT/tax records.</li>
              <li>Provide order status updates and respond to support or follow-up inquiries.</li>
            </ul>
          </div>

          <Separator />

          {/* 4. Data Security */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <Lock className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">4. Data Security &amp; Retention</h2>
            </div>
            <p className="text-muted-foreground leading-relaxed text-sm md:text-base">
              We protect all stored client records and credentials using encrypted HTTPS transport, secure password hashing, role-based access control (RBAC), and immutable audit logging for financial and order records. We never sell or rent customer or corporate contact lists to third-party marketers.
            </p>
          </div>

          <Separator />

          {/* 5. Your Rights */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <UserCheck className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold text-foreground">5. Your Privacy Rights</h2>
            </div>
            <p className="text-muted-foreground leading-relaxed text-sm md:text-base">
              You may request access to, correction of, or deletion of your personal contact details and uploaded artwork files at any time (subject to statutory accounting and tax record retention requirements for completed invoices).
            </p>
          </div>

          {/* Contact Box */}
          <div className="p-6 rounded-2xl bg-card border border-border/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="font-bold text-foreground flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-primary" /> Privacy Inquiries
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Contact {brandName} at {contactPhone}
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
