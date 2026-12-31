/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { MoreVertical, Edit, Eye, EyeOff, Loader2, Save, Plus, PlusCircle, Trash2, ArrowUpRight } from 'lucide-react';
import { toast } from 'sonner';
import Swal from 'sweetalert2';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ImageUpload } from '@/components/ui/image-upload';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface PortfolioShowcaseItem {
  _id?: string;
  title: string;
  slug?: string;
  clientName?: string;
  category?: string;
  images?: string[];
  quantityDelivered?: string;
}

export interface HorizontalShowcaseConfig {
  enabled?: boolean;
  introLine1?: string;
  introLine2?: string;
  introLine3?: string;
  introCaption?: string;
  pinStatement?: string;
  galleryImages?: string[];
  outroImage?: string;
  outroTitle?: string;
  outroLink?: string;
}

const MAX_GALLERY_IMAGES = 5;

const DEFAULT_GALLERY_IMAGES = [
  'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=1000&q=80',
];

const DEFAULT_OUTRO_IMAGE =
  'https://images.unsplash.com/photo-1513885535751-8b9238bd345a?auto=format&fit=crop&w=800&q=80';

const DEFAULT_CONFIG: Required<HorizontalShowcaseConfig> = {
  enabled: true,
  introLine1: 'Crafted',
  introLine2: 'Corporate',
  introLine3: 'Gifting',
  introCaption: 'Bespoke executive gift sets, custom logo engraving & pan-Bangladesh bulk delivery.',
  pinStatement:
    'From executive leather diaries and laser-engraved metal pens to luxury festive hampers — every detail is tailored to carry your brand.',
  galleryImages: DEFAULT_GALLERY_IMAGES,
  outroImage: DEFAULT_OUTRO_IMAGE,
  outroTitle: 'Curated by MAGPIE',
  outroLink: '/request-quotation',
};

const HORIZONTAL_SHOWCASE_CSS = `
.hs-container {
  position: relative;
  width: 100%;
  max-width: 100%;
  overflow-x: clip;
}

.hs-intro-section {
  min-height: 85vh;
  width: 100%;
  position: relative;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 2rem;
  padding: 50px 10vw;
  place-items: center;
  background: transparent;
  color: var(--foreground);
}

.hs-intro-heading {
  font-size: clamp(3rem, 7vw, 5.25rem);
  line-height: 0.98;
  font-weight: 800;
  margin-bottom: 1rem;
  position: absolute;
  top: clamp(3rem, 8vw, 7rem);
  left: 10vw;
  z-index: 4;
  letter-spacing: -0.03em;
  overflow-wrap: break-word;
  hyphens: auto;
}

.hs-intro-heading span {
  display: block;
}

.hs-intro-caption {
  position: absolute;
  bottom: clamp(3rem, 8vw, 7rem);
  right: 10vw;
  width: min(260px, 75vw);
  line-height: 1.55;
  font-size: 0.95rem;
  color: var(--muted-foreground);
}

.hs-pin-section {
  height: 100vh;
  width: 100%;
  overflow: hidden;
  display: flex;
  align-items: center;
  background: var(--foreground);
  color: var(--background);
}

.hs-pin-wrap {
  height: 100vh;
  display: flex;
  justify-content: flex-start;
  align-items: center;
  padding: 50px 10vw;
  gap: 5vw;
  width: max-content;
  will-change: transform;
}

.hs-pin-statement {
  font-size: clamp(1.4rem, 2.5vw, 2.25rem);
  line-height: 1.35;
  font-weight: 600;
  min-width: min(55vw, 520px);
  max-width: 520px;
  padding-right: 3vw;
  color: var(--background);
}

.hs-pin-img {
  height: 76vh;
  width: auto;
  min-width: min(52vw, 560px);
  max-width: 78vw;
  object-fit: cover;
  flex-shrink: 0;
  display: block;
}

@media (max-width: 768px) {
  .hs-intro-section {
    min-height: auto;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 1rem;
    padding: 2rem 1.5rem 1.75rem;
  }
  .hs-intro-heading {
    position: static;
    margin-bottom: 0;
  }
  .hs-intro-caption {
    position: static;
    width: 100%;
    max-width: 340px;
  }
  .hs-outro-section {
    min-height: auto;
    padding: 2rem 1.5rem;
    gap: 1.25rem;
  }
  .hs-outro-img {
    height: auto;
    max-height: 360px;
    width: 100%;
  }
  .hs-pin-section {
    height: auto;
    overflow-x: auto;
    overflow-y: hidden;
    -webkit-overflow-scrolling: touch;
    scroll-snap-type: x mandatory;
    touch-action: pan-x pan-y;
    scrollbar-width: none;
  }
  .hs-pin-section::-webkit-scrollbar {
    display: none;
  }
  .hs-pin-wrap {
    height: auto;
    padding: 2rem 1.25rem;
    gap: 1rem;
    align-items: stretch;
  }
  .hs-pin-slide {
    scroll-snap-align: center;
  }
  .hs-pin-img {
    height: 54vh;
    max-height: 420px;
    min-width: 80vw;
    max-width: 82vw;
  }
  .hs-pin-statement {
    min-width: 82vw;
    max-width: 82vw;
    padding-right: 0.5rem;
    scroll-snap-align: center;
    display: flex;
    align-items: center;
  }
}

.hs-outro-section {
  min-height: 85vh;
  width: 100%;
  position: relative;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 2.5rem;
  padding: 60px 10vw;
  place-items: center;
  background: transparent;
  color: var(--foreground);
}

.hs-outro-img {
  height: min(72vh, 580px);
  width: auto;
  max-width: 100%;
  object-fit: cover;
  display: block;
}

.hs-outro-credit {
  font-size: clamp(1.75rem, 3.2vw, 2.75rem);
  font-weight: 800;
  letter-spacing: -0.02em;
  max-width: 420px;
}

.hs-outro-credit a {
  color: var(--foreground);
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  border-bottom: 2px solid var(--primary);
  padding-bottom: 0.25rem;
  transition: color 0.25s ease;
}

.hs-outro-credit a:hover {
  color: var(--primary);
}
`;

export function HorizontalShowcaseSection({
  initialConfig,
  portfolioItems = [],
}: {
  initialConfig?: HorizontalShowcaseConfig;
  portfolioItems?: PortfolioShowcaseItem[];
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pinSectionRef = useRef<HTMLElement | null>(null);
  const pinWrapRef = useRef<HTMLDivElement | null>(null);

  const role = (session?.user as any)?.role;
  const isAdmin = Boolean(
    role && ['admin', 'super_admin', 'manager', 'moderator'].includes(role)
  );

  const [config, setConfig] = useState<Required<HorizontalShowcaseConfig>>(() => ({
    enabled: initialConfig?.enabled ?? DEFAULT_CONFIG.enabled,
    introLine1: initialConfig?.introLine1 || DEFAULT_CONFIG.introLine1,
    introLine2: initialConfig?.introLine2 || DEFAULT_CONFIG.introLine2,
    introLine3: initialConfig?.introLine3 || DEFAULT_CONFIG.introLine3,
    introCaption: initialConfig?.introCaption || DEFAULT_CONFIG.introCaption,
    pinStatement: initialConfig?.pinStatement || DEFAULT_CONFIG.pinStatement,
    galleryImages:
      Array.isArray(initialConfig?.galleryImages) && initialConfig.galleryImages.length > 0
        ? initialConfig.galleryImages.slice(0, MAX_GALLERY_IMAGES)
        : DEFAULT_CONFIG.galleryImages,
    outroImage: initialConfig?.outroImage || DEFAULT_CONFIG.outroImage,
    outroTitle: initialConfig?.outroTitle || DEFAULT_CONFIG.outroTitle,
    outroLink: initialConfig?.outroLink || DEFAULT_CONFIG.outroLink,
  }));

  const canAddMoreImages = config.galleryImages.length < MAX_GALLERY_IMAGES;

  const validPortfolioSlides = (portfolioItems || [])
    .filter((item) => Array.isArray(item.images) && Boolean(item.images[0]))
    .slice(0, MAX_GALLERY_IMAGES)
    .map((item) => ({
      image: item.images![0],
      title: item.title,
      href: `/portfolio/${item.slug || item._id || ''}`.replace(/\/$/, '') || '/portfolio',
      clientName: item.clientName || '',
      category: item.category || 'Corporate Portfolio',
      isPortfolio: true,
    }));

  const displaySlides =
    validPortfolioSlides.length > 0
      ? validPortfolioSlides
      : config.galleryImages.map((imgUrl, idx) => ({
          image: imgUrl,
          title: `Corporate Showcase ${idx + 1}`,
          href: '/portfolio',
          clientName: '',
          category: 'Portfolio',
          isPortfolio: false,
        }));

  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Required<HorizontalShowcaseConfig>>(config);

  // Quick single-image Edit / Add modal state
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [editingImageTarget, setEditingImageTarget] = useState<number | 'new' | 'outro' | null>(null);
  const [singleImageUrl, setSingleImageUrl] = useState('');

  useEffect(() => {
    if (!config.enabled || typeof window === 'undefined') return;
    const pinSection = pinSectionRef.current;
    const pinWrap = pinWrapRef.current;
    if (!pinSection || !pinWrap) return;

    let mm: any;
    let cancelled = false;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;

    (async () => {
      try {
        const gsapMod = await import('gsap');
        const stMod = await import('gsap/ScrollTrigger');
        if (cancelled || !pinSectionRef.current || !pinWrapRef.current) return;

        const gsap = gsapMod.default || gsapMod;
        const ScrollTrigger = stMod.default || stMod.ScrollTrigger;
        gsap.registerPlugin(ScrollTrigger);

        mm = gsap.matchMedia();
        // Desktop (>= 768px): pinned vertical-wheel -> horizontal scroll
        // Mobile (< 768px): native horizontal touch swipe / left-right drag
        mm.add('(min-width: 768px)', () => {
          const getScrollDistance = () => {
            const wrap = pinWrapRef.current;
            if (!wrap) return 0;
            return Math.max(0, wrap.scrollWidth - window.innerWidth);
          };

          gsap.to(pinWrapRef.current, {
            x: () => -getScrollDistance(),
            ease: 'none',
            scrollTrigger: {
              trigger: pinSectionRef.current,
              pin: true,
              scrub: 1,
              start: 'top top',
              end: () => `+=${Math.max(getScrollDistance(), window.innerHeight * 0.5)}`,
              invalidateOnRefresh: true,
              anticipatePin: 1,
            },
          });
        }, containerRef);

        refreshTimer = setTimeout(() => {
          ScrollTrigger.refresh();
        }, 350);
      } catch {
        // Ignore GSAP load error
      }
    })();

    return () => {
      cancelled = true;
      if (refreshTimer) clearTimeout(refreshTimer);
      mm?.revert?.();
    };
  }, [config.enabled, config.galleryImages, config.pinStatement, portfolioItems]);

  const openEditor = () => {
    setForm({
      ...config,
      galleryImages: [...config.galleryImages],
    });
    setEditOpen(true);
  };

  const persistConfig = async (next: Required<HorizontalShowcaseConfig>) => {
    setSaving(true);
    try {
      const getRes = await fetch('/api/settings');
      const current = getRes.ok ? await getRes.json() : {};
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...current,
          horizontalShowcase: next,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to save horizontal showcase');
      }
      setConfig(next);
      toast.success('Horizontal showcase section updated!');
      setEditOpen(false);
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || 'Error saving horizontal showcase');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedImages = form.galleryImages
      .map((u) => u.trim())
      .filter(Boolean)
      .slice(0, MAX_GALLERY_IMAGES);
    if (cleanedImages.length === 0) {
      toast.error('Please keep at least 1 gallery image');
      return;
    }
    await persistConfig({
      ...form,
      introLine1: form.introLine1.trim() || DEFAULT_CONFIG.introLine1,
      introLine2: form.introLine2.trim() || DEFAULT_CONFIG.introLine2,
      introLine3: form.introLine3.trim() || DEFAULT_CONFIG.introLine3,
      introCaption: form.introCaption.trim() || DEFAULT_CONFIG.introCaption,
      pinStatement: form.pinStatement.trim() || DEFAULT_CONFIG.pinStatement,
      galleryImages: cleanedImages,
      outroImage: form.outroImage.trim() || DEFAULT_CONFIG.outroImage,
      outroTitle: form.outroTitle.trim() || DEFAULT_CONFIG.outroTitle,
      outroLink: form.outroLink.trim() || '/request-quotation',
    });
  };

  const openSingleImageEditor = (target: number | 'new' | 'outro') => {
    if (target === 'new' && !canAddMoreImages) {
      toast.info(`Maximum ${MAX_GALLERY_IMAGES} images allowed. Edit or delete an existing image first.`);
      return;
    }
    setEditingImageTarget(target);
    if (target === 'new') {
      setSingleImageUrl('');
    } else if (target === 'outro') {
      setSingleImageUrl(config.outroImage || '');
    } else {
      setSingleImageUrl(config.galleryImages[target] || '');
    }
    setImageModalOpen(true);
  };

  const handleSaveSingleImage = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = singleImageUrl.trim();
    if (!url) {
      toast.error('Please upload an image or paste an image URL');
      return;
    }

    if (editingImageTarget === 'outro') {
      await persistConfig({ ...config, outroImage: url });
      setImageModalOpen(false);
      return;
    }

    const nextImages = [...config.galleryImages];
    if (editingImageTarget === 'new') {
      if (nextImages.length >= MAX_GALLERY_IMAGES) {
        toast.info(`Maximum ${MAX_GALLERY_IMAGES} images allowed.`);
        return;
      }
      nextImages.push(url);
    } else if (typeof editingImageTarget === 'number') {
      nextImages[editingImageTarget] = url;
    }

    await persistConfig({ ...config, galleryImages: nextImages });
    setImageModalOpen(false);
  };

  const handleDeleteGalleryImage = async (idx: number) => {
    if (config.galleryImages.length <= 1) {
      toast.info('At least 1 image must remain in the gallery.');
      return;
    }

    const confirm = await Swal.fire({
      title: 'Delete Gallery Image?',
      text: `Image #${idx + 1} will be removed from the horizontal showcase.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Yes, delete',
    });
    if (!confirm.isConfirmed) return;

    const nextImages = config.galleryImages.filter((_, i) => i !== idx);
    await persistConfig({ ...config, galleryImages: nextImages });
  };

  const handleToggleVisibility = async () => {
    await persistConfig({ ...config, enabled: !config.enabled });
  };

  if (!config.enabled && !isAdmin) return null;

  return (
    <div ref={containerRef} className="hs-container border-y border-border/50">
      <style dangerouslySetInnerHTML={{ __html: HORIZONTAL_SHOWCASE_CSS }} />

      {/* Admin 3-Dot Action Menu */}
      {isAdmin && (
        <div className="absolute top-4 right-4 z-30 flex items-center gap-2">
          {!config.enabled && (
            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-muted text-muted-foreground border border-border">
              Hidden from visitors
            </span>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Horizontal showcase admin actions"
                title="Edit Horizontal Showcase"
                className="flex items-center justify-center size-9 rounded-full bg-background/95 backdrop-blur-sm border border-border text-foreground hover:bg-primary hover:text-primary-foreground shadow-sm transition-colors cursor-pointer"
              >
                <MoreVertical className="size-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 z-[60]">
              <DropdownMenuItem onClick={openEditor} className="cursor-pointer">
                <Edit className="mr-2 size-4 text-primary" />
                Edit Horizontal Showcase
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleToggleVisibility}
                disabled={saving}
                className="cursor-pointer"
              >
                {config.enabled ? (
                  <>
                    <EyeOff className="mr-2 size-4 text-muted-foreground" />
                    Hide Section
                  </>
                ) : (
                  <>
                    <Eye className="mr-2 size-4 text-primary" />
                    Show Section
                  </>
                )}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {config.enabled ? (
        <>
          {/* 1. Editorial Intro Section */}
          <section className="hs-intro-section">
            <div>
              <h2 className="hs-intro-heading font-logo">
                <span>{config.introLine1}</span>
                <span>{config.introLine2}</span>
                <span>{config.introLine3}</span>
              </h2>
              <p className="hs-intro-caption">{config.introCaption}</p>
            </div>
          </section>

          {/* 2. Pinned Horizontal Scroll Gallery */}
          <section ref={pinSectionRef} className="hs-pin-section">
            <div ref={pinWrapRef} className="hs-pin-wrap">
              <h2 className="hs-pin-statement">{config.pinStatement}</h2>
              {displaySlides.map((slide, idx) => (
                <div key={`${slide.image}-${idx}`} className="hs-pin-slide relative shrink-0 group">
                  {isAdmin && (
                    <div className="absolute top-3 right-3 z-30">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-label={`Gallery image ${idx + 1} actions`}
                            title="Edit / Manage Portfolio"
                            className="flex items-center justify-center size-9 rounded-full bg-background/95 backdrop-blur-sm border border-border text-foreground hover:bg-primary hover:text-primary-foreground shadow-md transition-colors cursor-pointer"
                          >
                            <MoreVertical className="size-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56 z-[70]">
                          {slide.isPortfolio ? (
                            <DropdownMenuItem
                              onClick={() => router.push('/admin/portfolio')}
                              className="cursor-pointer"
                            >
                              <Edit className="mr-2 size-4 text-primary" />
                              Manage Portfolio Projects
                            </DropdownMenuItem>
                          ) : (
                            <>
                              <DropdownMenuItem
                                onClick={() => openSingleImageEditor(idx)}
                                className="cursor-pointer"
                              >
                                <Edit className="mr-2 size-4 text-primary" />
                                Edit Image #{idx + 1}
                              </DropdownMenuItem>
                              {canAddMoreImages && (
                                <DropdownMenuItem
                                  onClick={() => openSingleImageEditor('new')}
                                  className="cursor-pointer"
                                >
                                  <PlusCircle className="mr-2 size-4 text-primary" />
                                  Add New Image ({config.galleryImages.length}/{MAX_GALLERY_IMAGES})
                                </DropdownMenuItem>
                              )}
                            </>
                          )}
                          <DropdownMenuItem
                            onClick={openEditor}
                            className="cursor-pointer"
                          >
                            <Edit className="mr-2 size-4 text-muted-foreground" />
                            Edit Full Section
                          </DropdownMenuItem>
                          {!slide.isPortfolio && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => handleDeleteGalleryImage(idx)}
                                className="cursor-pointer text-destructive focus:text-destructive"
                              >
                                <Trash2 className="mr-2 size-4" />
                                Delete Image
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  )}
                  <Link
                    href={slide.href}
                    className="relative block overflow-hidden cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary"
                    title={`View Portfolio — ${slide.title}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={slide.image}
                      alt={slide.title}
                      className="hs-pin-img transition-transform duration-500 group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-foreground/90 via-foreground/45 to-transparent p-5 md:p-6">
                      <div className="min-w-0">
                        {slide.category && (
                          <span className="inline-block text-[10px] font-semibold uppercase tracking-[0.2em] text-background/80 mb-1">
                            {slide.category}
                          </span>
                        )}
                        <p className="text-base md:text-lg font-bold text-background leading-snug line-clamp-1">
                          {slide.title}
                        </p>
                        {slide.clientName && (
                          <p className="text-xs text-background/80 line-clamp-1">
                            Client: {slide.clientName}
                          </p>
                        )}
                      </div>
                    </div>
                  </Link>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Outro Feature Section */}
          <section className="hs-outro-section">
            <div className="relative">
              {isAdmin && (
                <div className="absolute top-3 right-3 z-30">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label="Closing image actions"
                        title="Edit Closing Image"
                        className="flex items-center justify-center size-9 rounded-full bg-background/95 backdrop-blur-sm border border-border text-foreground hover:bg-primary hover:text-primary-foreground shadow-md transition-colors cursor-pointer"
                      >
                        <MoreVertical className="size-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-48 z-[70]">
                      <DropdownMenuItem
                        onClick={() => openSingleImageEditor('outro')}
                        className="cursor-pointer"
                      >
                        <Edit className="mr-2 size-4 text-primary" />
                        Edit Closing Image
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={openEditor} className="cursor-pointer">
                        <Edit className="mr-2 size-4 text-muted-foreground" />
                        Edit Full Section
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              )}
              <Link href="/portfolio" className="block overflow-hidden cursor-pointer group" title="View Full Portfolio">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={validPortfolioSlides[0]?.image || config.outroImage || DEFAULT_OUTRO_IMAGE}
                  alt={config.outroTitle}
                  className="hs-outro-img transition-transform duration-500 group-hover:scale-[1.02]"
                  loading="lazy"
                />
              </Link>
            </div>
            <h2 className="hs-outro-credit font-logo">
              <Link href={config.outroLink || '/request-quotation'}>
                {config.outroTitle}
                <ArrowUpRight className="size-7 shrink-0" />
              </Link>
            </h2>
          </section>
        </>
      ) : (
        <div className="py-8 px-6 text-center text-sm text-muted-foreground">
          Horizontal Scroll Showcase is currently hidden. Use the 3-dot menu to show or edit it.
        </div>
      )}

      {/* Inline Homepage Editor Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Horizontal Scroll Showcase</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 py-2">
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Intro Line 1</Label>
                <Input
                  value={form.introLine1}
                  onChange={(e) => setForm({ ...form, introLine1: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Intro Line 2</Label>
                <Input
                  value={form.introLine2}
                  onChange={(e) => setForm({ ...form, introLine2: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Intro Line 3</Label>
                <Input
                  value={form.introLine3}
                  onChange={(e) => setForm({ ...form, introLine3: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Intro Caption (Bottom Right)</Label>
              <Input
                value={form.introCaption}
                onChange={(e) => setForm({ ...form, introCaption: e.target.value })}
              />
            </div>

            <div className="space-y-1">
              <Label>Pinned Statement (Inside Dark Horizontal Strip)</Label>
              <Textarea
                rows={3}
                value={form.pinStatement}
                onChange={(e) => setForm({ ...form, pinStatement: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Horizontal Gallery Images ({form.galleryImages.length}/{MAX_GALLERY_IMAGES})</Label>
                <span className="text-[11px] text-muted-foreground">
                  Ratio: 4:5 Portrait (900×1100px)
                </span>
              </div>
              <div className="space-y-3">
                {form.galleryImages.map((img, idx) => (
                  <div key={idx} className="p-3 rounded-lg border border-border bg-muted/20 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">Image #{idx + 1}</span>
                      {form.galleryImages.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-destructive hover:text-destructive"
                          onClick={() =>
                            setForm({
                              ...form,
                              galleryImages: form.galleryImages.filter((_, i) => i !== idx),
                            })
                          }
                        >
                          <Trash2 className="size-3.5 mr-1" /> Remove
                        </Button>
                      )}
                    </div>
                    <ImageUpload
                      value={img}
                      onUpload={(url: string) => {
                        const next = [...form.galleryImages];
                        next[idx] = url || '';
                        setForm({ ...form, galleryImages: next });
                      }}
                      folder="banners"
                      compact
                    />
                    <Input
                      placeholder="Or paste image URL (https://...)"
                      value={img}
                      onChange={(e) => {
                        const next = [...form.galleryImages];
                        next[idx] = e.target.value;
                        setForm({ ...form, galleryImages: next });
                      }}
                    />
                  </div>
                ))}
              </div>
              {form.galleryImages.length < MAX_GALLERY_IMAGES && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setForm({ ...form, galleryImages: [...form.galleryImages, ''] })
                  }
                >
                  <Plus className="size-4 mr-1.5" /> Add Gallery Image ({form.galleryImages.length}/{MAX_GALLERY_IMAGES})
                </Button>
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-border">
              <Label>Closing Feature Image</Label>
              <ImageUpload
                value={form.outroImage}
                onUpload={(url: string) => setForm({ ...form, outroImage: url || '' })}
                folder="banners"
                compact
              />
              <Input
                placeholder="Or paste closing image URL"
                value={form.outroImage}
                onChange={(e) => setForm({ ...form, outroImage: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Closing Title</Label>
                <Input
                  value={form.outroTitle}
                  onChange={(e) => setForm({ ...form, outroTitle: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>Closing Link</Label>
                <Input
                  value={form.outroLink}
                  onChange={(e) => setForm({ ...form, outroLink: e.target.value })}
                  placeholder="/request-quotation"
                />
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditOpen(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Save className="mr-2 size-4" />}
                Save Section
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* Quick Single Image Edit / Add Modal */}
      <Dialog open={imageModalOpen} onOpenChange={setImageModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingImageTarget === 'new'
                ? `Add Gallery Image (${config.galleryImages.length}/${MAX_GALLERY_IMAGES})`
                : editingImageTarget === 'outro'
                ? 'Edit Closing Feature Image'
                : `Edit Gallery Image #${typeof editingImageTarget === 'number' ? editingImageTarget + 1 : ''}`}
            </DialogTitle>
            <DialogDescription>
              Upload a new photo or paste an image URL. Recommended Ratio: 4:5 Portrait (900×1100px).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveSingleImage} className="space-y-4 py-2">
            <ImageUpload
              value={singleImageUrl}
              onUpload={(url: string) => setSingleImageUrl(url || '')}
              folder="banners"
            />
            <Input
              placeholder="Or paste image URL (https://...)"
              value={singleImageUrl}
              onChange={(e) => setSingleImageUrl(e.target.value)}
              required
            />
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setImageModalOpen(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Save className="mr-2 size-4" />}
                Save Image
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
