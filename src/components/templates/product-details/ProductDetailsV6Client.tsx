/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  ShoppingCart,
  Heart,
  MoreVertical,
  Edit,
  Trash2,
  Settings,
  PlusCircle,
  Loader2,
  Share2,
  MessageCircle,
  Truck,
  SlidersHorizontal,
  FileText,
  Zap,
  ChevronRight,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import { generateHtml } from '@/lib/server-html';
import ShareDialog from '@/components/storefront/ShareDialog';
import { RatingStars } from '@/components/ui/rating-stars';
import ProductVideoThumbnailModal from '@/components/storefront/ProductVideoThumbnailModal';
import ReviewsSection from '@/components/storefront/ReviewsSection';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { toggleWishlist } from '@/store/slices/wishlistSlice';
import { validateAndAddToCart } from '@/lib/cart-seller';
import { fbEvent } from '@/lib/fpixel';
import { ttEvent } from '@/lib/tiktok';
import { useSettings } from '@/components/SettingsProvider';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const CURRENCY_SYMBOL = '৳';

interface ProductDetailsV6ClientProps {
  product: any;
}

export default function ProductDetailsV6Client({ product }: ProductDetailsV6ClientProps) {
  const dispatch = useAppDispatch();
  const { data: session } = useSession();
  const wishlist = useAppSelector((state) => state.wishlist.items);
  const cartItems = useAppSelector((state) => state.cart.items);
  const isInWishlist = wishlist.includes(product?._id);
  const router = useRouter();
  const userRole = (session?.user as any)?.role;
  const isAdmin = userRole === 'admin' || userRole === 'super_admin';

  const settings = useSettings();
  const whatsappNumber = settings?.socialLinks?.whatsapp || null;
  const storeName = settings?.brandName || process.env.NEXT_PUBLIC_STORE_NAME || 'Store';

  const [quantity, setQuantity] = useState(1);
  const [selectedImage, setSelectedImage] = useState(0);
  const [zoomPos, setZoomPos] = useState({ x: 0, y: 0, percentageX: 0, percentageY: 0 });
  const [showZoom, setShowZoom] = useState(false);
  const defaultVariant = product.variants && product.variants.length > 0 ? product.variants[0] : null;
  const [selectedColor, setSelectedColor] = useState<string | null>(defaultVariant?.color || null);
  const [selectedSize, setSelectedSize] = useState<string | null>(defaultVariant?.size || null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [activeInfoTab, setActiveInfoTab] = useState<'details' | 'reviews'>('details');

  const uniqueColors = useMemo(
    () =>
      Array.from(new Set((product.variants || []).map((v: any) => v.color))).filter(
        Boolean
      ) as string[],
    [product.variants]
  );

  const effectiveColor =
    selectedColor && uniqueColors.includes(selectedColor)
      ? selectedColor
      : uniqueColors[0] || null;

  const availableSizes = useMemo(
    () =>
      (product.variants || [])
        .filter((v: any) => (!effectiveColor || v.color === effectiveColor) && (v.stock || 0) > 0)
        .map((v: any) => v.size)
        .filter(Boolean) as string[],
    [product.variants, effectiveColor]
  );

  const effectiveSize =
    selectedSize && availableSizes.includes(selectedSize)
      ? selectedSize
      : availableSizes[0] || null;

  const activeVariant = useMemo(
    () =>
      (product.variants || []).find(
        (v: any) =>
          String(v.color || '').trim() === String(effectiveColor || '').trim() &&
          String(v.size || '').trim() === String(effectiveSize || '').trim()
      ),
    [product.variants, effectiveColor, effectiveSize]
  );

  const allImages = useMemo(() => {
    if (activeVariant) {
      const activeImages = [...(activeVariant.images || []), activeVariant.image].filter(
        Boolean
      ) as string[];
      if (activeImages.length > 0) {
        return Array.from(new Set(activeImages));
      }
    }
    return product.images || [];
  }, [activeVariant, product.images]);

  const currentImageIndex =
    selectedImage >= 0 && selectedImage < (allImages?.length || 0) ? selectedImage : 0;

  useEffect(() => {
    if (!product) return;
    const viewContentPayload = {
      content_name: product.name,
      content_category: product.categories?.[0]?.name || 'Uncategorized',
      content_ids: [product._id],
      content_type: 'product',
      value: product.salePrice || product.price,
      currency: 'BDT',
    };
    const trackingUser = {
      em: session?.user?.email || undefined,
      ph: (session?.user as any)?.phone || undefined,
      fn: session?.user?.name || undefined,
    };
    fbEvent('ViewContent', viewContentPayload, trackingUser);
    ttEvent('ViewContent', viewContentPayload, trackingUser);
  }, [product?._id, session]);

  const hasVariants = Boolean(product.variants && product.variants.length > 0);
  const currentVariant = activeVariant || defaultVariant;

  const displayPrice = hasVariants ? (currentVariant?.price ?? 0) : (product.price ?? 0);
  const rawSalePrice = hasVariants ? currentVariant?.salePrice : product.salePrice;
  const hasDiscount = Boolean(rawSalePrice && rawSalePrice > 0 && rawSalePrice < displayPrice);
  const effectivePrice = hasDiscount ? rawSalePrice : displayPrice;
  const discountPercent =
    hasDiscount && displayPrice > 0
      ? Math.round(((displayPrice - effectivePrice) / displayPrice) * 100)
      : 0;
  const availableStock = hasVariants ? (currentVariant?.stock ?? 0) : (product.stock ?? 0);
  const displaySku = currentVariant?.sku || product.sku || '';
  const primaryCategory = product.categories?.[0]?.name || 'Corporate Gifts';

  const insideDhakaCharge = Number((settings as any)?.deliveryChargeInsideDhaka ?? 60);
  const outsideDhakaCharge = Number((settings as any)?.deliveryChargeOutsideDhaka ?? 120);
  const freeDeliveryThreshold = Number((settings as any)?.freeDeliveryThreshold ?? 0);
  const isFreeDelivery =
    (product as any)?.deliveryCharge === 0 ||
    Boolean((product as any)?.freeDelivery) ||
    (insideDhakaCharge === 0 && outsideDhakaCharge === 0) ||
    (freeDeliveryThreshold > 0 && effectivePrice >= freeDeliveryThreshold);

  const handleAddToCart = async (redirectToCheckout = false) => {
    if (availableStock <= 0) {
      toast.error('This product is currently out of stock');
      return;
    }
    const safeQty = Math.max(1, Math.min(quantity, availableStock));
    const itemToAdd = {
      productId: product._id,
      name: product.name,
      price: effectivePrice,
      basePrice: displayPrice,
      quantity: safeQty,
      image: allImages[0] || product.images?.[0],
      color: effectiveColor || undefined,
      size: effectiveSize || undefined,
      sku: currentVariant?.sku || product.sku,
    };

    await validateAndAddToCart({
      cartItems,
      newItem: itemToAdd,
      dispatch,
      onSuccess: () => {
        const payload = {
          content_name: product.name,
          content_category: primaryCategory,
          content_ids: [product._id],
          content_type: 'product',
          value: effectivePrice * safeQty,
          currency: 'BDT',
          quantity: safeQty,
        };
        const trackingUser = {
          em: session?.user?.email || undefined,
          ph: (session?.user as any)?.phone || undefined,
          fn: session?.user?.name || undefined,
        };
        fbEvent('AddToCart', payload, trackingUser);
        ttEvent('AddToCart', payload, trackingUser);

        if (redirectToCheckout) {
          router.push('/checkout');
        } else {
          toast.success(`${product.name} added to cart`);
        }
      },
    });
  };

  const handleToggleWishlist = async () => {
    if (!session?.user) {
      toast.error('Please login to save items to your wishlist');
      return;
    }
    dispatch(toggleWishlist(product._id));
    const willBeInWishlist = !isInWishlist;
    if (willBeInWishlist) {
      const wishlistPayload = {
        content_name: product.name,
        content_category: primaryCategory,
        content_ids: [product._id],
        content_type: 'product',
        value: effectivePrice,
        currency: 'BDT',
      };
      const trackingUser = {
        em: session?.user?.email || undefined,
        ph: (session?.user as any)?.phone || undefined,
        fn: session?.user?.name || undefined,
      };
      fbEvent('AddToWishlist', wishlistPayload, trackingUser);
      ttEvent('AddToWishlist', wishlistPayload, trackingUser);
    }
    try {
      const res = await fetch('/api/wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: product._id }),
      });
      if (!res.ok) throw new Error('Wishlist sync failed');
      toast.success(willBeInWishlist ? 'Added to wishlist' : 'Removed from wishlist');
    } catch {
      dispatch(toggleWishlist(product._id));
      toast.error('Failed to update wishlist');
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/products/${product.slug}`, { method: 'DELETE' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to delete product');
      }
      toast.success('Product deleted');
      setShowDeleteModal(false);
      router.push('/shop');
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || 'Delete failed');
    } finally {
      setIsDeleting(false);
    }
  };

  const cleanWhatsapp = whatsappNumber ? String(whatsappNumber).replace(/\D/g, '') : '';
  const whatsappHref = cleanWhatsapp
    ? `https://wa.me/${cleanWhatsapp.startsWith('01') ? `88${cleanWhatsapp}` : cleanWhatsapp}?text=${encodeURIComponent(
        `Hello! I have a question about "${product.name}".`
      )}`
    : null;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    let x = e.clientX - left;
    let y = e.clientY - top;

    const lensWidth = 150;
    const lensHeight = 150;

    x = Math.max(lensWidth / 2, Math.min(x, width - lensWidth / 2));
    y = Math.max(lensHeight / 2, Math.min(y, height - lensHeight / 2));

    const percentageX = width > lensWidth ? ((x - lensWidth / 2) / (width - lensWidth)) * 100 : 50;
    const percentageY = height > lensHeight ? ((y - lensHeight / 2) / (height - lensHeight)) * 100 : 50;

    setZoomPos({
      x: x - lensWidth / 2,
      y: y - lensHeight / 2,
      percentageX,
      percentageY,
    });
  };

  return (
    <div className="w-full pt-1 pb-8 md:pt-2 md:pb-10 space-y-8">
      {/* Main 5 / 7 Split matching the editorial reference layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Left: Thumbnails (left rail on desktop, bottom on mobile) + Main 1:1 Image */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 z-30 self-start w-full max-w-[560px] mx-auto lg:mx-0 space-y-2.5">
          <div className="flex flex-col-reverse md:flex-row gap-2.5 md:items-stretch">
            {/* Preview Thumbnails + Video Thumbnail (top of rail): Matches exact height of main image on Desktop, horizontal row on Mobile */}
            {(allImages.length > 1 || Boolean(product.videoUrl)) && (
              <div className="w-full md:w-[76px] shrink-0 md:relative">
                <div className="flex flex-row md:flex-col gap-2 overflow-x-auto md:overflow-x-hidden md:overflow-y-auto md:absolute md:inset-0 pb-1 md:pb-0 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                  {product.videoUrl && (
                    <ProductVideoThumbnailModal
                      videoUrl={product.videoUrl}
                      thumbnailImage={allImages[0] || '/placeholder.png'}
                      title={product.name}
                      className="shrink-0 w-[68px] h-[68px] md:w-[74px] md:h-[74px] rounded-none"
                    />
                  )}
                  {allImages.map((img: string, idx: number) => (
                    <button
                      key={`${img}-${idx}`}
                      type="button"
                      onClick={() => setSelectedImage(idx)}
                      className={`relative shrink-0 w-[68px] h-[68px] md:w-[74px] md:h-[74px] overflow-hidden border-2 transition-all cursor-pointer ${
                        idx === currentImageIndex
                          ? 'border-primary ring-1 ring-primary'
                          : 'border-border/60 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <Image
                        src={img}
                        alt={`${product.name} preview ${idx + 1}`}
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Main 1:1 Image + Micro-Zoom 3.0x */}
            <div className="relative group/zoom flex-1 w-full">
              <div
                className="relative w-full aspect-square bg-muted/30 overflow-hidden border border-border/60 cursor-crosshair"
                onMouseMove={handleMouseMove}
                onMouseEnter={() => setShowZoom(true)}
                onMouseLeave={() => setShowZoom(false)}
              >
                <Image
                  src={allImages[currentImageIndex] || '/placeholder.png'}
                  alt={product.name}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  className="object-cover"
                />
                {showZoom && allImages[currentImageIndex] && (
                  <div
                    className="absolute border border-primary/40 bg-primary/10 shadow-inner pointer-events-none hidden lg:block"
                    style={{
                      width: '150px',
                      height: '150px',
                      left: `${zoomPos.x}px`,
                      top: `${zoomPos.y}px`,
                    }}
                  />
                )}
                {hasDiscount && discountPercent > 0 && (
                  <span className="absolute top-3 left-3 bg-primary text-primary-foreground text-xs font-bold px-2.5 py-1 uppercase tracking-wider z-10 shadow-sm">
                    -{discountPercent}% OFF
                  </span>
                )}
              </div>

              {/* External Micro-Zoom 3.0x Preview Window (matches V1) */}
              {showZoom && allImages[currentImageIndex] && (
                <div className="absolute left-full ml-8 top-0 w-[125%] h-full border-2 border-primary/20 bg-background shadow-2xl z-50 pointer-events-none overflow-hidden hidden lg:block animate-in fade-in zoom-in-95 duration-200">
                  <div
                    className="w-full h-full bg-no-repeat"
                    style={{
                      backgroundImage: `url(${allImages[currentImageIndex]})`,
                      backgroundSize: '300%',
                      backgroundPosition: `${zoomPos.percentageX}% ${zoomPos.percentageY}%`,
                    }}
                  />
                  <div className="absolute top-4 left-4">
                    <Badge
                      variant="secondary"
                      className="bg-background/85 backdrop-blur-sm shadow-sm font-bold uppercase tracking-tight text-[9px]"
                    >
                      Micro-Zoom 3.0x
                    </Badge>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Main Description & Actions */}
        <div className="lg:col-span-7 relative z-10 px-0 sm:px-2 space-y-4">
          {/* Breadcrumbs (matches V1) */}
          <nav
            aria-label="Breadcrumb"
            className="hidden md:flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
          >
            <Link href="/" className="hover:text-primary transition-colors">
              Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
            <Link href="/shop" className="hover:text-primary transition-colors">
              Shop
            </Link>
            {product.categories?.[0]?.slug && (
              <>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
                <Link
                  href={`/shop?category=${encodeURIComponent(product.categories[0].slug)}`}
                  className="hover:text-primary transition-colors"
                >
                  {primaryCategory}
                </Link>
              </>
            )}
            <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
            <span className="text-foreground font-medium line-clamp-1 max-w-[260px] sm:max-w-md">
              {product.name}
            </span>
          </nav>

          {/* Top bar: Category + Request Quote & Admin 3-dot */}
          <div className="flex items-center justify-between gap-3">
            <div className="text-[10px] sm:text-xs md:text-sm font-extrabold uppercase tracking-wider text-primary">
              Category: {primaryCategory}
            </div>
            <div className="flex items-center gap-1.5">
              <Link
                href={`/request-quotation?product=${encodeURIComponent(product.name)}`}
                className="h-8 px-3 rounded-none border border-primary/40 bg-primary/5 hover:bg-primary hover:text-primary-foreground text-primary font-semibold text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <FileText className="h-3.5 w-3.5" />
                Request Quote
              </Link>
              {isAdmin && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon" className="h-8 w-8 rounded-none">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onClick={() => router.push(`/admin/products/${product.slug}/edit`)}>
                      <Edit className="mr-2 h-4 w-4 text-primary" /> Edit Product
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => router.push('/admin/products/new')}>
                      <PlusCircle className="mr-2 h-4 w-4 text-primary" /> Add New Product
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => router.push('/admin/system-design')}>
                      <Settings className="mr-2 h-4 w-4 text-muted-foreground" /> System Design
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => setShowDeleteModal(true)}
                      className="text-destructive focus:text-destructive"
                    >
                      <Trash2 className="mr-2 h-4 w-4" /> Delete Product
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>

          {/* Product Title + Rating, Reviews & Share (matches V1) */}
          <div className="space-y-2.5">
            <h1 className="text-lg sm:text-xl md:text-2xl font-bold tracking-tight text-foreground leading-snug">
              {product.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <button
                type="button"
                onClick={() => {
                  setActiveInfoTab('reviews');
                  document.getElementById('v6-details-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="inline-flex items-center gap-1.5 hover:text-primary transition-colors cursor-pointer"
              >
                <RatingStars rating={product.ratings || 0} starClassName="h-3.5 w-3.5" />
                <span className="font-bold text-foreground">
                  {Number(product.ratings || 0).toFixed(1)}
                </span>
              </button>
              <Separator orientation="vertical" className="h-3.5" />
              <button
                type="button"
                onClick={() => {
                  setActiveInfoTab('reviews');
                  document.getElementById('v6-details-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="hover:text-primary transition-colors cursor-pointer"
              >
                <span className="font-bold text-foreground">{product.numReviews || 0}</span> Reviews
              </button>
              <Separator orientation="vertical" className="h-3.5" />
              <button
                type="button"
                onClick={() => setIsShareOpen(true)}
                className="inline-flex items-center gap-1.5 font-semibold text-foreground hover:text-primary transition-colors cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Share</span>
              </button>
            </div>
          </div>

          {/* Price Area + Available / SKU (matches V1 rule) */}
          <div className="space-y-1.5 py-1">
            {hasDiscount && (
              <p className="text-base text-muted-foreground">
                <del>
                  {CURRENCY_SYMBOL}
                  {Math.round(displayPrice).toLocaleString()}
                </del>{' '}
                <span className="font-semibold text-destructive">({discountPercent}% off)</span>
              </p>
            )}
            <p className="text-3xl md:text-[2rem] font-extrabold text-foreground">
              {CURRENCY_SYMBOL}
              {Math.round(effectivePrice).toLocaleString()}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span
                className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                  availableStock > 0
                    ? 'bg-primary/15 text-primary'
                    : 'bg-destructive/15 text-destructive'
                }`}
              >
                {availableStock > 0 ? 'Available' : 'Out of stock'}
              </span>
              {displaySku && (
                <span className="text-xs text-muted-foreground font-mono">| SKU: {displaySku}</span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {isFreeDelivery
                ? '(Free delivery included on this product)'
                : '(Delivery charge may apply on checkout)'}
            </p>
          </div>

          {/* Variant Selectors (Color thumbnail swatches + Size pills, matches V1) */}
          {hasVariants && (uniqueColors.length > 0 || availableSizes.length > 0) && (
            <div className="space-y-3 pt-1">
              {uniqueColors.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Color: <span className="text-foreground font-bold">{effectiveColor}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {uniqueColors.map((color) => {
                      const isColorOutOfStock = (product.variants || [])
                        .filter((v: any) => v.color === color)
                        .every((v: any) => (v.stock || 0) <= 0);
                      const variantWithImg = (product.variants || []).find(
                        (v: any) => v.color === color && (v.image || (v.images && v.images.length > 0))
                      );
                      const swatchImg = variantWithImg?.images?.[0] || variantWithImg?.image;

                      return (
                        <button
                          key={color}
                          type="button"
                          disabled={isColorOutOfStock}
                          title={color}
                          onClick={() => {
                            setSelectedColor(color);
                            setSelectedImage(0);
                          }}
                          className={`relative transition-all cursor-pointer border-2 ${
                            effectiveColor === color
                              ? 'border-primary ring-1 ring-primary/30'
                              : isColorOutOfStock
                              ? 'border-dashed border-border opacity-40 cursor-not-allowed'
                              : 'border-border hover:border-primary'
                          } ${swatchImg ? 'w-12 h-12 p-0.5 bg-background' : 'px-3 py-1.5 text-xs font-semibold'} ${
                            !swatchImg && effectiveColor === color
                              ? 'bg-primary text-primary-foreground'
                              : !swatchImg
                              ? 'bg-background text-foreground'
                              : ''
                          }`}
                        >
                          {swatchImg ? (
                            <div className="relative w-full h-full overflow-hidden">
                              <Image
                                src={swatchImg}
                                alt={color}
                                fill
                                sizes="48px"
                                className="object-cover"
                              />
                            </div>
                          ) : (
                            color
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {availableSizes.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Size: <span className="text-foreground font-bold">{effectiveSize}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {availableSizes.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        className={`px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                          effectiveSize === size
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-background text-foreground border-border hover:border-primary'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Action Buttons: Row 1 = Wishlist, Add to cart, Qty | Row 2 = Buy Now matching Wishlist + Add to cart */}
          <div className="grid grid-cols-[1fr_1fr_76px] sm:grid-cols-[150px_150px_80px] gap-2 pt-2">
            <button
              type="button"
              onClick={handleToggleWishlist}
              className={`h-10 px-3 rounded-none font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer border ${
                isInWishlist
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-primary/60 bg-transparent text-primary hover:bg-primary hover:text-primary-foreground'
              }`}
            >
              <Heart className={`h-4 w-4 ${isInWishlist ? 'fill-primary text-primary' : ''}`} />
              {isInWishlist ? 'Wishlisted' : 'Wishlist'}
            </button>

            <button
              type="button"
              disabled={availableStock <= 0}
              onClick={() => handleAddToCart(false)}
              className="h-10 px-3 rounded-none border border-primary/60 bg-transparent text-primary hover:bg-primary hover:text-primary-foreground font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <ShoppingCart className="h-4 w-4" />
              Add to cart
            </button>

            <div className="h-10 w-full flex items-stretch rounded-none border border-primary/60 bg-background focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
              <input
                type="number"
                min={1}
                max={Math.max(1, availableStock)}
                value={quantity}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (!isNaN(val)) {
                    setQuantity(Math.max(1, Math.min(val, Math.max(1, availableStock))));
                  }
                }}
                aria-label="Quantity"
                className="w-full min-w-0 bg-transparent px-1.5 text-sm font-bold text-center text-foreground focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
              <div className="flex flex-col border-l border-primary/40 w-6 shrink-0">
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={quantity >= Math.max(1, availableStock)}
                  onClick={() => setQuantity((q) => Math.min(q + 1, Math.max(1, availableStock)))}
                  className="flex-1 flex items-center justify-center border-b border-primary/40 text-foreground hover:bg-primary hover:text-primary-foreground disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <ChevronUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="flex-1 flex items-center justify-center text-foreground hover:bg-primary hover:text-primary-foreground disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <ChevronDown className="h-3 w-3" />
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={availableStock <= 0}
              onClick={() => handleAddToCart(true)}
              className="col-span-3 h-10 px-4 rounded-none bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm font-semibold text-sm inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Zap className="h-4 w-4" />
              Buy Now
            </button>
          </div>

          {/* Product Details & Customer Reviews Tabs */}
          <div id="v6-details-tabs" className="space-y-4 pt-2 scroll-mt-24">
            <div className="flex items-center gap-6 border-b border-border">
              <button
                type="button"
                onClick={() => setActiveInfoTab('details')}
                className={`pb-2.5 text-sm font-bold uppercase tracking-wide border-b-2 transition-colors cursor-pointer -mb-px ${
                  activeInfoTab === 'details'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                Product Details
              </button>
              <button
                type="button"
                onClick={() => setActiveInfoTab('reviews')}
                className={`pb-2.5 text-sm font-bold uppercase tracking-wide border-b-2 transition-colors cursor-pointer -mb-px inline-flex items-center gap-1.5 ${
                  activeInfoTab === 'reviews'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                Customer Reviews
                <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                  {product.numReviews || 0}
                </span>
              </button>
            </div>

            {activeInfoTab === 'details' ? (
              <div className="space-y-3">
                <div
                  className="prose prose-sm max-w-none text-foreground/90 leading-relaxed"
                  dangerouslySetInnerHTML={{
                    __html: generateHtml(product.description || 'No description available.'),
                  }}
                />
                {Array.isArray(product.attributes) && product.attributes.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-3">
                    {product.attributes.map((attr: any, i: number) => (
                      <div
                        key={i}
                        className="flex items-center justify-between border border-border/60 bg-muted/20 px-3 py-1.5 text-xs"
                      >
                        <span className="text-muted-foreground font-medium">{attr.key}</span>
                        <span className="text-foreground font-semibold">{attr.value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <Suspense
                fallback={
                  <div className="py-6 text-center text-sm text-muted-foreground">
                    Loading reviews...
                  </div>
                }
              >
                <ReviewsSection productId={product._id} />
              </Suspense>
            )}
          </div>

          {/* Questions / Live Chat Callout Box */}
          <div className="flex items-start gap-4 bg-muted/50 border border-border/70 p-4">
            <MessageCircle className="h-8 w-8 text-primary shrink-0 mt-0.5" />
            <div className="space-y-1.5 text-sm text-foreground/90">
              <p>
                Have a question about our products at <strong>{storeName}</strong>? Feel free to
                contact our representatives via WhatsApp or email.
              </p>
              <div className="flex flex-wrap gap-3 text-xs font-semibold">
                {whatsappHref ? (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    Contact Support →
                  </a>
                ) : (
                  <Link href="/contact" className="text-primary hover:underline">
                    Contact Support →
                  </Link>
                )}
              </div>
            </div>
          </div>

          {/* Delivery Info */}
          <div className="space-y-4 pt-1">
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-foreground flex items-center gap-2">
                <Truck className="h-4 w-4 text-primary shrink-0" />
                Delivery done in 2–5 days from date of purchase
              </p>
              <p className="text-xs text-muted-foreground pl-6">
                Order now to get fast pan-Bangladesh delivery
              </p>
            </div>

            <div className="space-y-0.5">
              <p className="text-sm font-bold text-foreground flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-primary shrink-0" />
                Delivery options
              </p>
              <p className="text-xs text-muted-foreground pl-6">
                {isFreeDelivery ? (
                  <span className="font-semibold text-primary">
                    Free Delivery (All over Bangladesh)
                  </span>
                ) : (
                  <>
                    Inside Dhaka:{' '}
                    {insideDhakaCharge === 0
                      ? 'Free'
                      : `${CURRENCY_SYMBOL}${insideDhakaCharge}`}{' '}
                    • Outside Dhaka:{' '}
                    {outsideDhakaCharge === 0
                      ? 'Free'
                      : `${CURRENCY_SYMBOL}${outsideDhakaCharge}`}
                    {freeDeliveryThreshold > 0 &&
                      ` • Free delivery on orders over ${CURRENCY_SYMBOL}${freeDeliveryThreshold.toLocaleString()}`}
                  </>
                )}{' '}
                • Corporate bulk & custom branding available
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Share Dialog */}
      <ShareDialog
        isOpen={isShareOpen}
        onOpenChange={setIsShareOpen}
        title={product.name}
      />

      {/* Admin Delete Confirmation Dialog */}
      <Dialog open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Product?</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete &ldquo;{product.name}&rdquo;?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteModal(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
