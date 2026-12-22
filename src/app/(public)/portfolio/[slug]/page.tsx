/* eslint-disable @typescript-eslint/no-explicit-any */
import { cache } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import mongoose from 'mongoose';
import dbConnect from '@/lib/db';
import PortfolioItem from '@/models/PortfolioItem';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Package,
  Sparkles,
} from 'lucide-react';

export const revalidate = 31536000;

export async function generateStaticParams() {
  try {
    await dbConnect();
    const docs = await PortfolioItem.find({ isActive: true }).select('slug').limit(100).lean();
    return docs.filter((d: any) => d.slug).map((d: any) => ({ slug: String(d.slug) }));
  } catch {
    return [];
  }
}

const findPortfolioItem = cache(async (rawSlug: string) => {
  await dbConnect();
  const decoded = decodeURIComponent(rawSlug);
  const orConditions: any[] = [{ slug: decoded }, { slug: rawSlug }];
  if (mongoose.Types.ObjectId.isValid(decoded)) {
    orConditions.push({ _id: decoded });
  }
  return PortfolioItem.findOne({ isActive: true, $or: orConditions }).lean();
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item: any = await findPortfolioItem(slug);
  if (!item) {
    return { title: 'Portfolio Project Not Found' };
  }
  return {
    title: `${item.title} | Corporate Portfolio`,
    description: item.description?.slice(0, 160) || `Corporate gifting project: ${item.title}`,
    openGraph: {
      title: item.title,
      description: item.description?.slice(0, 160) || '',
      images: item.images?.[0] ? [item.images[0]] : [],
    },
  };
}

export default async function PortfolioDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item: any = await findPortfolioItem(slug);

  if (!item) {
    notFound();
  }

  const relatedDocs: any[] = await PortfolioItem.find({
    isActive: true,
    _id: { $ne: item._id },
  })
    .sort({ featured: -1, sortOrder: 1, createdAt: -1 })
    .limit(3)
    .lean();

  const images: string[] = Array.isArray(item.images) ? item.images.filter(Boolean) : [];
  const mainImage = images[0] || '';
  const extraImages = images.slice(1);
  const completedFormatted = item.completedDate
    ? new Date(item.completedDate).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : null;

  return (
    <div className="container mx-auto px-4 py-8 md:py-12 max-w-6xl space-y-10">
      {/* Top Breadcrumb / Back */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href="/portfolio">
            <ArrowLeft className="h-4 w-4 mr-1.5" />
            Back to Portfolio
          </Link>
        </Button>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Link href="/" className="hover:text-primary transition-colors">
            Home
          </Link>
          <span>/</span>
          <Link href="/portfolio" className="hover:text-primary transition-colors">
            Portfolio
          </Link>
          <span>/</span>
          <span className="text-foreground font-medium line-clamp-1 max-w-[220px]">
            {item.title}
          </span>
        </div>
      </div>

      {/* Main Showcase Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Visuals */}
        <div className="lg:col-span-7 space-y-4">
          {mainImage ? (
            <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-border bg-muted shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mainImage}
                alt={item.title}
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="aspect-[4/3] w-full rounded-xl border border-border bg-muted flex items-center justify-center text-muted-foreground">
              <Briefcase className="h-12 w-12 opacity-40" />
            </div>
          )}

          {extraImages.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {extraImages.map((img, idx) => (
                <div
                  key={`${img}-${idx}`}
                  className="aspect-[4/3] overflow-hidden rounded-lg border border-border bg-muted"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img}
                    alt={`${item.title} — view ${idx + 2}`}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Project Details */}
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="text-xs">
                {item.category || 'Corporate Gifts'}
              </Badge>
              {item.featured && (
                <Badge variant="default" className="text-xs">
                  <Sparkles className="h-3 w-3 mr-1" />
                  Featured Project
                </Badge>
              )}
            </div>

            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground leading-tight">
              {item.title}
            </h1>
          </div>

          {/* Metadata Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {item.clientName && (
              <div className="rounded-lg border border-border bg-card p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Building2 className="h-3.5 w-3.5 text-primary" />
                  Client Organization
                </div>
                <div className="text-sm font-semibold text-foreground">{item.clientName}</div>
              </div>
            )}
            {item.quantityDelivered && (
              <div className="rounded-lg border border-border bg-card p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Package className="h-3.5 w-3.5 text-primary" />
                  Quantity Delivered
                </div>
                <div className="text-sm font-semibold text-primary">{item.quantityDelivered}</div>
              </div>
            )}
            {completedFormatted && (
              <div className="rounded-lg border border-border bg-card p-3.5 space-y-1 sm:col-span-2">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5 text-primary" />
                  Completed Date
                </div>
                <div className="text-sm font-semibold text-foreground">{completedFormatted}</div>
              </div>
            )}
          </div>

          {/* Full Description */}
          <div className="space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Project Overview & Customization
            </h2>
            <p className="text-sm md:text-base text-foreground/90 leading-relaxed whitespace-pre-line">
              {item.description}
            </p>
          </div>

          {/* Standard Corporate Assurance */}
          <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-foreground">
              Included in Similar Corporate Orders
            </div>
            <ul className="space-y-1.5 text-xs md:text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                Custom logo engraving, UV printing, or blind embossing
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                Bespoke rigid gift box & branded packaging options
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                Corporate VAT invoicing & pan-Bangladesh bulk delivery
              </li>
            </ul>
          </div>

          {/* Action CTAs */}
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <Button asChild size="lg" className="flex-1">
              <Link href={`/request-quotation?product=${encodeURIComponent(item.title)}`}>
                Request Similar Quote
                <ArrowRight className="h-4 w-4 ml-1.5" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/shop">Browse Catalog</Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Related Projects */}
      {relatedDocs.length > 0 && (
        <section className="pt-8 border-t border-border space-y-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl md:text-2xl font-bold tracking-tight text-foreground">
              More Corporate Projects
            </h2>
            <Button asChild variant="ghost" size="sm">
              <Link href="/portfolio">
                View All
                <ArrowRight className="h-4 w-4 ml-1" />
              </Link>
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {relatedDocs.map((rel) => {
              const relHref = `/portfolio/${rel.slug || String(rel._id)}`;
              return (
                <Card key={String(rel._id)} className="overflow-hidden flex flex-col">
                  {rel.images?.[0] && (
                    <Link href={relHref} className="aspect-[4/3] bg-muted overflow-hidden block">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={rel.images[0]}
                        alt={rel.title}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                      />
                    </Link>
                  )}
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="text-xs">
                        {rel.category || 'Corporate Gifts'}
                      </Badge>
                      {rel.quantityDelivered && (
                        <span className="text-xs font-medium text-primary">
                          {rel.quantityDelivered}
                        </span>
                      )}
                    </div>
                    <CardTitle className="text-base mt-1">
                      <Link href={relHref} className="hover:text-primary transition-colors">
                        {rel.title}
                      </Link>
                    </CardTitle>
                    {rel.clientName && (
                      <CardDescription className="text-xs">
                        Client: {rel.clientName}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardContent className="pt-0">
                    <p className="text-xs text-muted-foreground line-clamp-2">{rel.description}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
