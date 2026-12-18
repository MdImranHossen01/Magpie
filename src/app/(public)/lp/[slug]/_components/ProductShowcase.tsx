'use client'; 

import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Star } from 'lucide-react';
import Image from 'next/image';
import { generateHtml } from '@/lib/server-html';
import { useAppDispatch } from '@/store/hooks';
import { addToCart } from '@/store/slices/cartSlice';
import { toast } from 'sonner';
import { fbEvent } from '@/lib/fpixel';
import { ttEvent } from '@/lib/tiktok';

export default function ProductShowcase({ content, productShowcaseCount }: { content: any; productShowcaseCount?: number }) {
  const dispatch = useAppDispatch();
  const [descExpanded, setDescExpanded] = useState(false);
  const [descOverflows, setDescOverflows] = useState(false);
  const descRef = useRef<HTMLDivElement | null>(null);

  const rawDesc = content.shortDescription || content.description || '';
  const renderedDescHtml = useMemo(() => (rawDesc ? generateHtml(rawDesc) : ''), [rawDesc]);

  useEffect(() => {
    setDescExpanded(false);
  }, [rawDesc]);

  useEffect(() => {
    const el = descRef.current;
    if (!el || descExpanded) return;
    setDescOverflows(el.scrollHeight > el.clientHeight + 2);
  }, [renderedDescHtml, descExpanded]);

  useEffect(() => {
    if (content.productId) {
      const viewContentPayload = {
        content_ids: [content.productId],
        content_name: content.title,
        content_type: 'product',
        value: content.salePrice || content.price,
        currency: 'BDT'
      };
      fbEvent('ViewContent', viewContentPayload, { em: '', ph: '' });
      ttEvent('ViewContent', viewContentPayload, { em: '', ph: '' });
    }
  }, [content.productId, content.title, content.salePrice, content.price]);

  return (
    <div className="container mx-auto px-4 max-w-6xl">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        {/* Product Image */}
        <div className="relative group">
          <div className="absolute -inset-4 bg-primary/10 rounded-[3rem] blur-2xl group-hover:bg-primary/20 transition-all" />
          {(() => {
            const rawImg = content.image || content.productImage || '';
            const resolvedImg = rawImg && !String(rawImg).includes('product-placeholder') ? rawImg : '';
            return resolvedImg ? (
              <Image
                src={resolvedImg}
                alt={content.title || 'Product'}
                width={600}
                height={600}
                priority
                unoptimized
                className="relative w-full h-auto rounded-[2rem] shadow-2xl object-cover"
              />
            ) : (
              <div className="relative w-full aspect-square rounded-[2rem] shadow-2xl bg-muted flex items-center justify-center text-muted-foreground text-sm font-semibold">
                No Product Image
              </div>
            );
          })()}
          {content.price > 0 && content.salePrice && content.salePrice < content.price && (
            <div className="absolute top-6 right-6 bg-red-600 text-white font-black px-6 py-2 rounded-full shadow-xl rotate-3">
              -{Math.round(((content.price - content.salePrice) / content.price) * 100)}% OFF
            </div>
          )}
          {content.price > 0 && content.salePrice && content.salePrice >= content.price && (
             <div className="absolute top-6 right-6 bg-emerald-600 text-white font-black px-6 py-2 rounded-full shadow-xl rotate-3">
               SALE
             </div>
          )}
        </div>

        {/* Product Details */}
        <div className="space-y-8">
          <div className="space-y-4">
            <div className="flex items-center gap-1 text-orange-500">
               {[1,2,3,4,5].map(i => <Star key={i} className="h-4 w-4 fill-current" />)}
               <span className="text-xs font-bold text-muted-foreground ml-2">(4.9/5 Based on 120+ Reviews)</span>
            </div>
            <h2 className="text-xl md:text-2xl font-bold tracking-tight leading-snug text-foreground">
              {content.title}
            </h2>
            <div className="flex items-baseline gap-4">
              <span className="text-4xl font-black text-primary">৳{content.salePrice || content.price}</span>
              {content.salePrice && content.salePrice < content.price && (
                <span className="text-2xl text-muted-foreground line-through opacity-50 font-bold">৳{content.price}</span>
              )}
            </div>
          </div>

          {renderedDescHtml && (
            <div className="space-y-1.5">
              <div className="relative">
                <div
                  ref={descRef}
                  className={`ProseMirror !px-0 !py-0 max-w-none text-base md:text-lg text-muted-foreground leading-relaxed ${
                    descExpanded ? '' : 'max-h-[4.9rem] overflow-hidden'
                  }`}
                  dangerouslySetInnerHTML={{ __html: renderedDescHtml }}
                />
                {!descExpanded && descOverflows && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-background to-transparent" />
                )}
              </div>
              {(descOverflows || descExpanded) && (
                <button
                  type="button"
                  onClick={() => setDescExpanded((v) => !v)}
                  className="text-sm font-bold text-primary hover:underline cursor-pointer"
                >
                  {descExpanded ? 'Show less' : 'More'}
                </button>
              )}
            </div>
          )}

          {Array.isArray(content.benefits) && content.benefits.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {content.benefits.map((benefit: string, idx: number) => (
                <div key={idx} className="flex items-center gap-3 bg-gray-50 p-4 rounded-2xl border-2 border-transparent hover:border-primary/20 transition-all">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                  <span className="font-bold text-sm text-gray-800">{benefit}</span>
                </div>
              ))}
            </div>
          )}

          <div className="pt-4 flex flex-wrap gap-4">
             <a 
               href="#order" 
               onClick={(e) => {
                 e.preventDefault();
                 window.dispatchEvent(new CustomEvent('select-lp-product', {
                   detail: {
                     productId: content.productId,
                     productName: content.title,
                     price: content.salePrice || content.price,
                     productImage: content.image
                   }
                 }));
                 setTimeout(() => {
                   document.getElementById('order')?.scrollIntoView({ behavior: 'smooth' });
                 }, 100);
               }}
               className="inline-flex items-center justify-center w-full md:w-auto bg-gray-900 text-white h-14 px-12 rounded-2xl font-black text-lg hover:bg-primary transition-colors shadow-lg"
             >
               Order Now
             </a>
             {productShowcaseCount && productShowcaseCount > 1 && (
               <button
                 onClick={() => {
                   dispatch(addToCart({
                     productId: content.productId,
                     name: content.title,
                     price: content.salePrice || content.price,
                     basePrice: content.price,
                     quantity: 1,
                     image: content.image
                   }));
                   
                   // Add To Cart Pixel Tracking
                   const addToCartPayload = {
                     content_ids: [content.productId],
                     content_name: content.title,
                     content_type: 'product',
                     value: content.salePrice || content.price,
                     currency: 'BDT',
                     num_items: 1,
                     contents: [{
                       id: content.productId,
                       quantity: 1,
                       item_price: content.salePrice || content.price
                     }]
                   };
                   fbEvent('AddToCart', addToCartPayload, { em: '', ph: '' });
                   ttEvent('AddToCart', addToCartPayload, { em: '', ph: '' });
                   
                   // Propagate selection to the checkout form
                   window.dispatchEvent(new CustomEvent('select-lp-product', {
                     detail: {
                       productId: content.productId,
                       productName: content.title,
                       price: content.salePrice || content.price,
                       productImage: content.image
                     }
                   }));
                   
                   toast.success(`"${content.title}" added to cart!`);
                 }}
                 className="inline-flex items-center justify-center w-full md:w-auto border-2 border-gray-900 text-gray-900 h-14 px-10 rounded-2xl font-black text-lg hover:bg-gray-100 transition-colors"
               >
                 Add to Cart
               </button>
             )}
          </div>
        </div>
      </div>
    </div>
  );
}
