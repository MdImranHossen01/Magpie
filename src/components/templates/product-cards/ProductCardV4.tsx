/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { ShoppingCart, Heart, Search, MoreVertical, Edit, Trash2, Settings } from 'lucide-react';
import { RatingStars } from '@/components/ui/rating-stars';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { addToCart } from '@/store/slices/cartSlice';
import { toggleWishlist } from '@/store/slices/wishlistSlice';
import { toast } from 'sonner';
import Swal from 'sweetalert2';
import { validateAndAddToCart } from '@/lib/cart-seller';
import { QuickViewModal } from './QuickViewModal';
import { ProductActionMenu } from './ProductActionMenu';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface ProductCardProps {
  product: {
    _id: string;
    name: string;
    slug: string;
    price: number;
    salePrice?: number;
    images: string[];
    isFeatured?: boolean;
    isNewArrival?: boolean;
    stock: number;
    categories?: any[];
    variants?: any[];
    ratings?: number;
    numReviews?: number;
    sku?: string;
    uploadedBy?: any;
  };
  isFlashSale?: boolean;
}

export default function ProductCardV4({ product: initialProduct, isFlashSale }: ProductCardProps) {
  const dispatch = useAppDispatch();
  const cartItems = useAppSelector((state) => state.cart.items);
  const { data: session, status } = useSession();
  const wishlist = useAppSelector((state) => state.wishlist.items);
  const isInWishlist = wishlist.includes(initialProduct._id);
  const router = useRouter();
  const isAdmin = (session?.user as any)?.role === 'admin';

  const hasVariants = Boolean(initialProduct.variants && initialProduct.variants.length > 0);
  const firstVariant = hasVariants ? initialProduct.variants![0] : null;

  const displayPrice = firstVariant && (firstVariant.price !== undefined && firstVariant.price !== null)
    ? Number(firstVariant.price)
    : Number(initialProduct.price ?? (initialProduct as any).retailPrice ?? 0);

  // If product has variants, discount MUST come strictly from firstVariant. Never fall back to main product salePrice!
  const rawSale = firstVariant
    ? (firstVariant.salePrice !== undefined && firstVariant.salePrice !== null ? Number(firstVariant.salePrice) : undefined)
    : (initialProduct.salePrice !== undefined && initialProduct.salePrice !== null ? Number(initialProduct.salePrice) : undefined);

  const hasDiscount = Boolean(rawSale !== undefined && rawSale > 0 && rawSale < displayPrice);
  const displaySalePrice = hasDiscount ? rawSale : undefined;

  const product = {
    ...initialProduct,
    price: isNaN(displayPrice) ? 0 : displayPrice,
    salePrice: displaySalePrice,
    stock: firstVariant?.stock ?? initialProduct.stock ?? 0,
    sku: firstVariant?.sku ?? initialProduct.sku,
    images: firstVariant?.image ? [firstVariant.image, ...((initialProduct.images || []).filter((img: string) => img !== firstVariant.image))] : (initialProduct.images || [])
  };

  const [showQuickViewModal, setShowQuickViewModal] = useState(false);

  const discount = hasDiscount && product.salePrice
    ? Math.round(((product.price - product.salePrice) / product.price) * 100)
    : 0;

  const handleAddToCartClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (hasVariants) {
      setShowQuickViewModal(true);
    } else {
      executeAddToCart();
    }
  };

  const executeAddToCart = async () => {
    const itemToAdd = {
      productId: (product as any).productId || product._id,
      resellerProductId: (product as any).productId ? product._id : undefined,
      name: product.name,
      price: product.salePrice ?? product.price,
      basePrice: product.price,
      quantity: 1,
      image: product.images?.[0] ?? '/placeholder.png',
      uploadedBy: (initialProduct as any).uploadedBy ? String((initialProduct as any).uploadedBy) : null,
    };

    await validateAndAddToCart({
      cartItems,
      newItem: itemToAdd,
      dispatch,
      onSuccess: () => {
        toast.success(`${product.name} added to cart`);
      }
    });
  };

  const handleFavorite = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (status === 'unauthenticated') {
      toast.error('Please login to save to wishlist');
      return;
    }

    // Optimistic update
    dispatch(toggleWishlist(product._id));
    const willBeInWishlist = !isInWishlist;

    try {
      const res = await fetch('/api/wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: product._id }),
      });

      if (!res.ok) {
        throw new Error('Server error updating wishlist');
      }

      toast.success(willBeInWishlist ? 'Saved to collection' : 'Removed from collection');
    } catch (err) {
      console.error('Wishlist error:', err);
      // Rollback
      dispatch(toggleWishlist(product._id));
      toast.error('Failed to sync collection. Please try again.');
    }
  };

  const handleQuickView = (e: React.MouseEvent) => {
    e.preventDefault();
    setShowQuickViewModal(true);
  };

  const handleDeleteProduct = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const result = await Swal.fire({
      title: 'Delete Product?',
      text: 'Are you sure you want to delete this product? This action is permanent.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      confirmButtonText: 'Yes, delete it!'
    });

    if (!result.isConfirmed) return;
    try {
      const res = await fetch(`/api/products/${product.slug}`, { method: 'DELETE' });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to delete product');
      }
      toast.success('Product removed successfully');
      router.refresh();
    } catch (err: any) {
      toast.error(`Error: ${err.message || 'Failed to delete product'}`);
    }
  };

  return (
    <div
      className="group relative h-full flex flex-col bg-background rounded-none p-4 transition-all duration-700 hover:shadow-2xl hover:shadow-primary/5"
      data-aos="fade-up"
    >
      {/* Boutique Image Container */}
      <div className="relative aspect-[3/4] rounded-none overflow-hidden transition-all duration-700 group-hover:shadow-[0_40px_80px_-20px_rgba(var(--primary-rgb),0.25)] group-hover:-translate-y-4">
        <Link prefetch={true} href={`/product/${product.slug}`} className="relative block h-full w-full">
          {product.images?.length > 1 ? (
            <>
              <Image
                src={product.images[0]}
                alt={product.name}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                className="object-cover transition-opacity duration-1000 group-hover:opacity-0"
              />
              <Image
                src={product.images[1]}
                alt={product.name}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                className="absolute inset-0 object-cover opacity-0 transition-opacity duration-1000 group-hover:opacity-100"
              />
            </>
          ) : (
            <Image
              src={product.images?.[0] || '/placeholder.png'}
              alt={product.name}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
              className="object-cover transition-transform duration-1000 group-hover:scale-105"
            />
          )}
        </Link>

        {/* Elegant Overlays */}
        <div className="absolute top-4 left-4 flex flex-col gap-2 z-10">
          {discount > 0 && (
            <span className="bg-background/90 backdrop-blur-md text-primary border border-primary/20 text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider shadow-sm">
              -{discount}% OFF
            </span>
          )}
          {isFlashSale && (
            <span className="bg-primary text-primary-foreground text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider shadow-sm animate-pulse">
              Flash Deal
            </span>
          )}
        </div>

        {/* Bottom Actions Overlay */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 hidden md:flex items-center gap-3 translate-y-12 opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100 z-10">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  className="h-10 w-10 rounded-full shadow-lg bg-background text-foreground hover:bg-primary hover:text-primary-foreground border border-border/60 transition-all duration-200"
                  onClick={handleFavorite}
                >
                  <Heart className={`h-4 w-4 ${isInWishlist ? 'fill-primary text-primary' : 'text-foreground'}`} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>{isInWishlist ? 'Remove from wishlist' : 'Add to wishlist'}</p>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  className="h-10 w-10 rounded-full shadow-lg bg-background text-foreground hover:bg-primary hover:text-primary-foreground border border-border/60 transition-all duration-200"
                  onClick={handleQuickView}
                >
                  <Search className="h-4 w-4 text-foreground hover:text-inherit" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Quick View</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        {/* Admin & Reseller Action Menu */}
        <ProductActionMenu product={product} className="top-4 right-4 bottom-auto" />
      </div>

      {/* Boutique Content Section */}
      <div className="px-[2px] pt-3 pb-2 md:px-2 md:pt-6 md:pb-2 flex flex-col items-center text-center">
        {(product.numReviews || 0) > 0 && (
          <div
            className="flex items-center gap-1.5 mb-2"
            aria-label={`${product.ratings || 0} out of 5 stars, ${product.numReviews || 0} reviews`}
          >
            <RatingStars rating={product.ratings || 0} starClassName="h-3 w-3" />
            <span className="text-[10px] text-muted-foreground font-black tracking-widest">
              ({product.numReviews})
            </span>
          </div>
        )}

        <Link prefetch={true} href={`/product/${product.slug}`} className="block mb-2">
          <h3 className="text-xs font-medium md:text-xl md:font-serif md:italic tracking-tight line-clamp-1 hover:text-primary transition-colors">
            {product.name}
          </h3>
        </Link>

        <div className="flex flex-col items-center gap-1 mb-4">
          <div className="flex items-center gap-2">
            <span className="text-2xl font-black text-primary">
              ৳{Math.round(hasDiscount && product.salePrice ? product.salePrice : (product.price || 0))}
            </span>
            {hasDiscount && (
              <span className="text-sm text-muted-foreground line-through opacity-50">
                ৳{Math.round(product.price ?? 0)}
              </span>
            )}
          </div>
          {product.isNewArrival && <span className="text-[9px] font-bold text-primary uppercase tracking-[0.3em]">New Collection</span>}
        </div>

        <Button
          variant="outline"
          className="w-full h-12 rounded-2xl border-neutral-200 dark:border-neutral-800 hover:bg-primary hover:text-white hover:border-primary transition-all duration-500 font-bold uppercase tracking-[0.2em] text-[10px]"
          onClick={handleAddToCartClick}
          disabled={product.stock === 0}
        >
          {product.stock === 0 ? 'Sold Out' : 'Discover More'}
        </Button>
      </div>

      <QuickViewModal
        product={initialProduct}
        isOpen={showQuickViewModal}
        onClose={() => setShowQuickViewModal(false)}
      />
    </div>
  );
}

