import { Metadata } from 'next';
import Link from 'next/link';
import {
  Gift,
  ShieldCheck,
  Sparkles,
  Truck,
  Layers,
  ArrowRight,
  Award,
  CheckCircle2,
  Building2,
  Palette,
  FileText,
  Clock,
} from 'lucide-react';
import connectToDatabase from '@/lib/db';
import GlobalSettings from '@/models/GlobalSettings';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: `About Us | ${process.env.NEXT_PUBLIC_STORE_NAME || 'MAGPIE'}`,
  description:
    'MAGPIE is a premier Corporate Gift Items & Promotional Merchandising company in Bangladesh, specializing in custom logo branding, executive gift sets, and nationwide B2B bulk supply.',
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
    console.error('Error fetching settings for about page:', error);
    return null;
  }
}

export default async function AboutPage() {
  const settings = await getSettings();
  const brandName = settings?.brandName || process.env.NEXT_PUBLIC_STORE_NAME || 'MAGPIE';

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* ── 1. Hero Section ── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary/10 via-background to-background py-20 md:py-28 border-b border-border/60">
        <div className="absolute top-0 right-1/4 -mt-20 h-96 w-96 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
        <div className="container mx-auto px-4 max-w-5xl text-center relative z-10 space-y-6">
          <div className="inline-flex items-center gap-2 bg-primary/10 text-primary border border-primary/20 px-4 py-1.5 rounded-full text-xs font-bold tracking-wide">
            <Sparkles className="h-4 w-4" />
            Corporate Gifting &amp; Custom Merchandising Partner
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight text-foreground leading-tight">
            Elevating Corporate Identity Through <span className="text-primary">Thoughtful Gifting</span>
          </h1>

          <p className="text-muted-foreground text-base md:text-lg max-w-3xl mx-auto leading-relaxed">
            <strong className="text-foreground">{brandName}</strong> is a premier Corporate Gift Items &amp; Promotional Merchandising company in Bangladesh. From executive leather diaries, laser-engraved metal pens, and insulated drinkware to bespoke festive hampers — we craft branded merchandise that leaves a lasting impression.
          </p>

          <div className="flex flex-wrap gap-4 justify-center pt-2">
            <Button asChild size="lg" className="font-bold rounded-xl shadow-lg hover:shadow-xl">
              <Link href="/request-quotation" className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Request a Quotation
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="rounded-xl">
              <Link href="/shop">Explore Catalog</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* ── 2. Key Highlights ── */}
      <section className="py-12 bg-card/60 backdrop-blur-sm border-b border-border/60">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            <div className="p-4 space-y-1">
              <p className="text-3xl md:text-4xl font-black text-primary">25+</p>
              <p className="text-xs md:text-sm text-muted-foreground font-semibold">Flexible Bulk MOQ</p>
            </div>
            <div className="p-4 space-y-1">
              <p className="text-3xl md:text-4xl font-black text-primary">64</p>
              <p className="text-xs md:text-sm text-muted-foreground font-semibold">Districts Nationwide Delivery</p>
            </div>
            <div className="p-4 space-y-1">
              <p className="text-3xl md:text-4xl font-black text-primary">100%</p>
              <p className="text-xs md:text-sm text-muted-foreground font-semibold">Custom Logo Quality Check</p>
            </div>
            <div className="p-4 space-y-1">
              <p className="text-3xl md:text-4xl font-black text-primary">72h</p>
              <p className="text-xs md:text-sm text-muted-foreground font-semibold">Express Turnaround Available</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── 3. Mission, Vision & Workflow ── */}
      <section className="py-16 md:py-24">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-3 py-1 rounded-full text-xs font-bold">
                <Building2 className="h-3.5 w-3.5" />
                Who We Are
              </div>

              <h2 className="text-3xl md:text-4xl font-black tracking-tight text-foreground leading-tight">
                Your End-to-End B2B Corporate Gifting Studio
              </h2>

              <p className="text-muted-foreground text-sm md:text-base leading-relaxed">
                Whether you are welcoming new employees, appreciating loyal clients, hosting an annual conference, or celebrating corporate milestones, {brandName} handles every stage — product sourcing, custom branding, luxury packaging, quality inspection, and pan-Bangladesh delivery.
              </p>

              <div className="space-y-4 pt-2">
                <div className="p-5 rounded-2xl bg-card border border-border/70 space-y-2">
                  <h4 className="font-bold text-foreground text-base flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-primary" /> Our Mission
                  </h4>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed pl-7">
                    To empower businesses and institutions across Bangladesh with high-quality, thoughtfully customized corporate gifts and promotional merchandise delivered with transparent pricing and dependable timelines.
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-card border border-border/70 space-y-2">
                  <h4 className="font-bold text-foreground text-base flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-primary" /> Our Vision
                  </h4>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed pl-7">
                    To be Bangladesh&apos;s most trusted corporate merchandising partner, setting the benchmark for craftsmanship, design precision, and seamless B2B procurement.
                  </p>
                </div>
              </div>
            </div>

            {/* Process Card */}
            <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-card via-background to-primary/10 p-8 border border-border/80 shadow-xl space-y-6">
              <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold">
                <Gift className="h-6 w-6" />
              </div>
              <h3 className="text-2xl font-black text-foreground">How Corporate Ordering Works</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                A transparent, 4-step B2B procurement workflow built for corporate teams:
              </p>
              <div className="space-y-3 text-sm text-foreground/90">
                <div className="flex items-start gap-3 p-3 rounded-xl bg-background/80 border border-border/60">
                  <span className="h-6 w-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center shrink-0">1</span>
                  <div>
                    <p className="font-bold">Browse &amp; Request Quotation</p>
                    <p className="text-xs text-muted-foreground">Select items, quantities, and branding preferences to receive a formal PDF quotation.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-xl bg-background/80 border border-border/60">
                  <span className="h-6 w-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center shrink-0">2</span>
                  <div>
                    <p className="font-bold">Digital Mockup &amp; Sample Approval</p>
                    <p className="text-xs text-muted-foreground">Review logo placement, engraving/embossing mockups, and physical samples before production.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-xl bg-background/80 border border-border/60">
                  <span className="h-6 w-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center shrink-0">3</span>
                  <div>
                    <p className="font-bold">Precision Branding &amp; QC</p>
                    <p className="text-xs text-muted-foreground">Laser engraving, UV printing, foil embossing, and multi-point quality inspection.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-xl bg-background/80 border border-border/60">
                  <span className="h-6 w-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center shrink-0">4</span>
                  <div>
                    <p className="font-bold">On-Time Delivery &amp; VAT Documentation</p>
                    <p className="text-xs text-muted-foreground">Scheduled delivery with official Invoice, Delivery Challan, and Money Receipt.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 4. Core Capabilities ── */}
      <section className="py-16 md:py-24 bg-card/40 border-y border-border/60">
        <div className="container mx-auto px-4 max-w-6xl space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <h2 className="text-3xl md:text-4xl font-black tracking-tight text-foreground">
              Why Leading Organizations Choose <span className="text-primary">{brandName}</span>
            </h2>
            <p className="text-sm md:text-base text-muted-foreground">
              Crafted for corporate procurement teams, HR departments, and brand managers.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: Palette,
                title: 'In-House Logo Customization',
                desc: 'Laser engraving, UV printing, screen printing, embroidery, and blind/foil embossing tailored to your exact brand guidelines.',
              },
              {
                icon: Layers,
                title: 'Curated Gift Box Packaging',
                desc: 'Magnetic-flap executive boxes, foam-cut inserts, custom sleeves, and personalized greeting cards.',
              },
              {
                icon: ShieldCheck,
                title: 'Strict Quality Assurance',
                desc: 'Every batch undergoes thorough inspection for finish, print durability, and packaging integrity prior to dispatch.',
              },
              {
                icon: FileText,
                title: 'Corporate Invoicing & Compliance',
                desc: 'Formal PDF quotations, VAT/Mushak invoices, delivery challans, and money receipts for smooth corporate accounting.',
              },
              {
                icon: Truck,
                title: 'Nationwide & Multi-Branch Delivery',
                desc: 'Reliable bulk delivery across Dhaka and all 64 districts, including multi-office drop-offs.',
              },
              {
                icon: Clock,
                title: 'Dedicated Account Support',
                desc: 'Fast response times, order milestone tracking, and express turnaround options for urgent corporate events.',
              },
            ].map((item, idx) => (
              <div
                key={idx}
                className="p-6 rounded-2xl bg-card border border-border/70 hover:border-primary/40 transition-colors space-y-3"
              >
                <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <item.icon className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-lg text-foreground">{item.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 5. CTA Section ── */}
      <section className="py-16 md:py-24">
        <div className="container mx-auto px-4 max-w-4xl text-center space-y-6">
          <div className="inline-flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-widest">
            <Award className="h-4 w-4" /> Ready to Elevate Your Brand?
          </div>
          <h2 className="text-3xl md:text-4xl font-black tracking-tight text-foreground">
            Let&apos;s Craft Your Next Corporate Gift Collection
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto text-sm md:text-base">
            Share your requirements, budget, and quantity — our team will prepare a tailored catalog proposal and formal quotation for your organization.
          </p>
          <div className="flex flex-wrap justify-center gap-4 pt-2">
            <Button asChild size="lg" className="rounded-xl font-bold">
              <Link href="/request-quotation">
                Request a Quotation <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="rounded-xl">
              <Link href="/contact">Contact Our Team</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
