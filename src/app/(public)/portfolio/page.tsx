import Link from 'next/link';
import dbConnect from '@/lib/db';
import PortfolioItem from '@/models/PortfolioItem';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Briefcase, ArrowRight } from 'lucide-react';
import PortfolioGridClient, { PortfolioCardItem } from './PortfolioGridClient';

// 1-year ISR + surgical purge on admin update — zero unnecessary Serverless/CDN calls!
export const revalidate = 31536000;

export default async function PublicPortfolioPage() {
  let serialized: PortfolioCardItem[] = [];
  try {
    await dbConnect();
    const docs = await PortfolioItem.find({ isActive: true })
      .sort({ featured: -1, sortOrder: 1, createdAt: -1 })
      .lean();

    serialized = docs.map((d: any) => ({
      _id: String(d._id),
      slug: d.slug || String(d._id),
      title: d.title || '',
      clientName: d.clientName || '',
      category: d.category || 'Corporate Gifts',
      description: d.description || '',
      images: Array.isArray(d.images) ? d.images : [],
      quantityDelivered: d.quantityDelivered || '',
    }));
  } catch (err) {
    console.error('[PublicPortfolioPage] Failed to load portfolio:', err);
  }

  return (
    <div className="container mx-auto px-4 py-10 max-w-6xl space-y-8">
      <div className="text-center space-y-3 max-w-2xl mx-auto">
        <Badge variant="secondary" className="px-3 py-1">
          <Briefcase className="h-3.5 w-3.5 mr-1.5" />
          Our Corporate Portfolio
        </Badge>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground">
          Featured Corporate Gift Projects
        </h1>
        <p className="text-sm md:text-base text-muted-foreground">
          Explore customized executive gift sets, branded merchandise, and bulk corporate deliveries crafted with precision.
        </p>
        <div className="pt-2">
          <Button asChild>
            <Link href="/request-quotation">
              Request a Quotation
              <ArrowRight className="h-4 w-4 ml-1.5" />
            </Link>
          </Button>
        </div>
      </div>

      <PortfolioGridClient items={serialized} />
    </div>
  );
}
