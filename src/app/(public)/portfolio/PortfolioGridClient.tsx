'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export interface PortfolioCardItem {
  _id: string;
  slug?: string;
  title: string;
  clientName?: string;
  category: string;
  description: string;
  images: string[];
  quantityDelivered?: string;
}

export default function PortfolioGridClient({ items }: { items: PortfolioCardItem[] }) {
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = ['All', ...Array.from(new Set(items.map((i) => i.category).filter(Boolean)))];
  const filtered =
    selectedCategory === 'All' ? items : items.filter((i) => i.category === selectedCategory);

  return (
    <div className="space-y-6">
      {categories.length > 1 && (
        <div className="flex flex-wrap justify-center gap-2">
          {categories.map((cat) => (
            <Button
              key={cat}
              size="sm"
              variant={selectedCategory === cat ? 'default' : 'outline'}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </Button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center space-y-3">
            <p className="text-muted-foreground">
              Portfolio projects will appear here once published from the admin panel.
            </p>
            <Button asChild variant="outline">
              <Link href="/shop">Browse Corporate Gift Catalog</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => {
            const detailHref = `/portfolio/${item.slug || item._id}`;
            return (
            <Card key={item._id} className="overflow-hidden flex flex-col">
              {item.images?.[0] && (
                <Link href={detailHref} className="aspect-[4/3] bg-muted overflow-hidden block">
                  <img
                    src={item.images[0]}
                    alt={item.title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                  />
                </Link>
              )}
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline" className="text-xs">
                    {item.category}
                  </Badge>
                  {item.quantityDelivered && (
                    <span className="text-xs font-medium text-primary">{item.quantityDelivered}</span>
                  )}
                </div>
                <CardTitle className="text-lg mt-1">
                  <Link href={detailHref} className="hover:text-primary transition-colors">
                    {item.title}
                  </Link>
                </CardTitle>
                {item.clientName && (
                  <CardDescription className="text-xs">Client: {item.clientName}</CardDescription>
                )}
              </CardHeader>
              <CardContent className="flex-1 flex flex-col justify-between gap-4">
                <p className="text-sm text-muted-foreground">{item.description}</p>
                <Button asChild variant="secondary" size="sm" className="w-full">
                  <Link href={`/request-quotation?product=${encodeURIComponent(item.title)}`}>
                    Request Similar Quote
                  </Link>
                </Button>
              </CardContent>
            </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
