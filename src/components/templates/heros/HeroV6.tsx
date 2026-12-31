/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, EffectCoverflow, Keyboard, Mousewheel, Pagination } from 'swiper/modules';
import { MoreVertical, Edit, PlusCircle, Trash2, Settings, Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import Swal from 'sweetalert2';
import { useSettings } from '@/components/SettingsProvider';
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

import 'swiper/css';
import 'swiper/css/effect-coverflow';
import 'swiper/css/pagination';

interface Banner {
  _id?: string;
  title?: string;
  subtitle?: string;
  image?: string;
  link?: string;
  primaryBtnText?: string;
  primaryBtnLink?: string;
  order?: number;
}

interface HeroV6Props {
  banners: Banner[];
}

const DEFAULT_COVERFLOW_SLIDES: Banner[] = [
  {
    _id: 'coverflow-1',
    title: 'Executive Gift Sets',
    subtitle:
      'Curated luxury corporate gift boxes featuring leather-bound journals, engraved metal pens, and vacuum flasks tailored with your company logo.',
    image:
      'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=900&q=80',
    primaryBtnText: 'explore',
    primaryBtnLink: '/shop',
  },
  {
    _id: 'coverflow-2',
    title: 'Branded Drinkware',
    subtitle:
      'Double-wall stainless steel insulated tumblers, smart temperature flasks, and ceramic executive mugs with precision laser engraving.',
    image:
      'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=900&q=80',
    primaryBtnText: 'explore',
    primaryBtnLink: '/shop',
  },
  {
    _id: 'coverflow-3',
    title: 'Smart Tech Accessories',
    subtitle:
      'Wireless charging pads, custom power banks, Bluetooth speakers, and sleek laptop sleeves designed for modern corporate teams.',
    image:
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80',
    primaryBtnText: 'explore',
    primaryBtnLink: '/shop',
  },
  {
    _id: 'coverflow-4',
    title: 'Custom Diaries & Pens',
    subtitle:
      'Premium hardcover notebooks, magnetic flap organizers, and executive rollerball pen sets crafted for conferences and onboarding.',
    image:
      'https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=900&q=80',
    primaryBtnText: 'explore',
    primaryBtnLink: '/shop',
  },
  {
    _id: 'coverflow-5',
    title: 'Festive Corporate Hampers',
    subtitle:
      'Bespoke seasonal gift hampers and branded merchandising kits with pan-Bangladesh bulk delivery and custom packaging.',
    image:
      'https://images.unsplash.com/photo-1513885535751-8b9238bd345a?auto=format&fit=crop&w=900&q=80',
    primaryBtnText: 'explore',
    primaryBtnLink: '/request-quotation',
  },
];

const HERO_V6_CSS = `
.hero-v6-main {
  position: relative;
  width: min(90rem, 90%);
  margin: 0 auto;
  display: flex;
  flex-direction: column-reverse;
  row-gap: 1.25rem;
  column-gap: 3rem;
  padding-block: 0.75rem 1.25rem;
}

@media screen and (min-width: 48rem) {
  .hero-v6-main {
    flex-direction: row;
    align-items: center;
    row-gap: 2rem;
    padding-block: 1.25rem 2.5rem;
  }
}

.hero-v6-title {
  text-transform: capitalize;
  letter-spacing: 0.8px;
  font-weight: 900;
  font-size: clamp(3.4375rem, 3.25rem + 0.75vw, 4rem);
  line-height: 1.1;
  background-color: var(--primary);
  background-image: linear-gradient(45deg, var(--primary), var(--foreground));
  background-size: 100%;
  background-repeat: repeat;
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.hero-v6-hr {
  display: block;
  background: var(--primary);
  height: 0.25rem;
  width: 6.25rem;
  border: none;
  margin: 1.125rem 0 1.875rem 0;
}

.hero-v6-cta {
  display: inline-block;
  text-decoration: none;
  text-transform: uppercase;
  color: var(--muted-foreground);
  font-weight: 500;
  background: var(--background);
  border-radius: 3.125rem;
  border: 2px solid var(--border);
  margin-top: 2.188rem;
  padding: 0.625rem 1.875rem;
  transition: 0.3s ease-in-out;
}

.hero-v6-cta:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.hero-v6-swiper {
  width: 100%;
  padding-top: 0.75rem;
}

@media screen and (min-width: 93.75rem) {
  .hero-v6-swiper {
    width: 85%;
  }
}

.hero-v6-swiper .swiper-pagination-bullet,
.hero-v6-swiper .swiper-pagination-bullet-active {
  background: var(--primary-foreground);
}

.hero-v6-swiper .swiper-pagination {
  bottom: 1.25rem !important;
}

.hero-v6-swiper .swiper-slide {
  width: 18.75rem;
  height: 28.125rem;
  border-radius: 0px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: flex-start;
  overflow: hidden;
  position: relative;
}

.hero-v6-swiper .hero-v6-slide-content {
  display: none;
  opacity: 0;
  padding-bottom: 0.625rem;
}

.hero-v6-swiper .swiper-slide-active .hero-v6-slide-content {
  display: block;
  opacity: 1;
}

.hero-v6-swiper .hero-v6-slide-title {
  color: var(--primary-foreground);
  font-weight: 400;
  font-size: 1.4rem;
  line-height: 1.4;
  margin-bottom: 0.625rem;
  padding: 0 0 0 1.563rem;
  text-transform: uppercase;
}

.hero-v6-swiper .hero-v6-slide-desc {
  color: color-mix(in srgb, var(--primary-foreground) 85%, transparent);
  font-weight: 300;
  padding: 0 1.563rem;
  line-height: 1.6;
  font-size: 0.75rem;
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.hero-v6-swiper .hero-v6-slide-btn {
  display: inline-block;
  text-decoration: none;
  text-transform: uppercase;
  color: var(--muted-foreground);
  font-weight: 500;
  background: var(--background);
  border-radius: 3.125rem;
  margin: 1.25rem 1.563rem 3.438rem 1.563rem;
  padding: 0.438em 1.875rem;
  font-size: 0.9rem;
  transition: 0.3s ease-in-out;
}

.hero-v6-swiper .hero-v6-slide-btn:hover {
  color: var(--primary);
}

.hero-v6-swiper .swiper-3d .swiper-slide-shadow-left,
.hero-v6-swiper .swiper-3d .swiper-slide-shadow-right {
  background-image: none;
}
`;

const isMongoId = (id?: string) => Boolean(id && /^[0-9a-fA-F]{24}$/.test(id));

export default function HeroV6({ banners }: HeroV6Props) {
  const router = useRouter();
  const { data: session } = useSession();
  const settings = useSettings();

  const role = (session?.user as any)?.role;
  const isAdmin = Boolean(
    role && ['admin', 'super_admin', 'manager', 'moderator'].includes(role)
  );

  const brandName = settings?.brandName || process.env.NEXT_PUBLIC_STORE_NAME || 'MAGPIE';
  const description =
    settings?.siteDescription ||
    'Elevate your brand presence with bespoke corporate gift sets, custom logo merchandising, and executive hampers crafted for lasting impressions.';

  const realBanners = (banners || []).slice(0, 5);
  const canAddMoreSlides = realBanners.length < 5;

  const activeBanners =
    realBanners.length >= 3
      ? realBanners
      : realBanners.length > 0
      ? [...realBanners, ...DEFAULT_COVERFLOW_SLIDES.slice(0, 5 - realBanners.length)]
      : DEFAULT_COVERFLOW_SLIDES;

  // Slide Edit / Create Modal state
  const [slideModalOpen, setSlideModalOpen] = useState(false);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [savingSlide, setSavingSlide] = useState(false);
  const [slideForm, setSlideForm] = useState({
    title: '',
    subtitle: '',
    image: '',
    primaryBtnText: 'explore',
    primaryBtnLink: '/shop',
  });

  // Hero Left Text Edit Modal state
  const [heroTextModalOpen, setHeroTextModalOpen] = useState(false);
  const [savingHeroText, setSavingHeroText] = useState(false);
  const [heroTextForm, setHeroTextForm] = useState({
    brandName,
    siteDescription: description,
  });

  const openEditSlide = (slide: Banner) => {
    setEditingSlideId(isMongoId(slide._id) ? slide._id! : null);
    setSlideForm({
      title: slide.title || '',
      subtitle: slide.subtitle || '',
      image: slide.image || '',
      primaryBtnText: slide.primaryBtnText || 'explore',
      primaryBtnLink: slide.primaryBtnLink || slide.link || '/shop',
    });
    setSlideModalOpen(true);
  };

  const openNewSlide = () => {
    if (!canAddMoreSlides) {
      toast.info('Maximum 5 hero slides allowed. Edit or delete an existing slide first.');
      return;
    }
    setEditingSlideId(null);
    setSlideForm({
      title: '',
      subtitle: '',
      image: '',
      primaryBtnText: 'explore',
      primaryBtnLink: '/shop',
    });
    setSlideModalOpen(true);
  };

  const handleSaveSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slideForm.title.trim() || !slideForm.image.trim()) {
      toast.error('Title and Image are required');
      return;
    }

    setSavingSlide(true);
    try {
      const url = editingSlideId
        ? `/api/admin/banners/${editingSlideId}`
        : '/api/admin/banners';
      const method = editingSlideId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: slideForm.title.trim(),
          subtitle: slideForm.subtitle.trim(),
          image: slideForm.image.trim(),
          link: slideForm.primaryBtnLink.trim() || '/shop',
          primaryBtnText: slideForm.primaryBtnText.trim() || 'explore',
          primaryBtnLink: slideForm.primaryBtnLink.trim() || '/shop',
          isActive: true,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to save slide');
      }

      toast.success(editingSlideId ? 'Hero slide updated!' : 'New hero slide added!');
      setSlideModalOpen(false);
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || 'Error saving slide');
    } finally {
      setSavingSlide(false);
    }
  };

  const handleDeleteSlide = async (slide: Banner) => {
    if (!isMongoId(slide._id)) {
      toast.info('Default demo slide cannot be deleted — add or edit a slide to replace it.');
      return;
    }

    const confirm = await Swal.fire({
      title: 'Delete Hero Slide?',
      text: `"${slide.title || 'This slide'}" will be permanently deleted.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Yes, delete',
    });
    if (!confirm.isConfirmed) return;

    try {
      const res = await fetch(`/api/admin/banners/${slide._id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete slide');
      toast.success('Hero slide deleted');
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || 'Error deleting slide');
    }
  };

  const handleSaveHeroText = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingHeroText(true);
    try {
      const getRes = await fetch('/api/settings');
      const current = getRes.ok ? await getRes.json() : {};
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...current,
          brandName: heroTextForm.brandName.trim() || brandName,
          siteDescription: heroTextForm.siteDescription.trim(),
        }),
      });
      if (!res.ok) throw new Error('Failed to update hero text');
      toast.success('Hero heading & description updated!');
      setHeroTextModalOpen(false);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('settings-updated'));
      }
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || 'Error updating hero text');
    } finally {
      setSavingHeroText(false);
    }
  };

  return (
    <section className="relative w-full overflow-hidden bg-transparent text-foreground">
      <style dangerouslySetInnerHTML={{ __html: HERO_V6_CSS }} />

      <div className="hero-v6-main">
        {/* Left Editorial Column */}
        <div className="relative w-full md:w-[42%] shrink-0">
          {isAdmin && (
            <div className="absolute top-0 right-0 z-30">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="Hero section admin actions"
                    title="Edit Hero Section"
                    className="flex items-center justify-center size-8 rounded-full bg-background/90 border border-border text-foreground hover:bg-primary hover:text-primary-foreground shadow-sm transition-colors cursor-pointer"
                  >
                    <MoreVertical className="size-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48 z-[60]">
                  <DropdownMenuItem
                    onClick={() => {
                      setHeroTextForm({ brandName, siteDescription: description });
                      setHeroTextModalOpen(true);
                    }}
                    className="cursor-pointer"
                  >
                    <Edit className="mr-2 size-4 text-primary" />
                    Edit Hero Text
                  </DropdownMenuItem>
                  {canAddMoreSlides && (
                    <DropdownMenuItem onClick={openNewSlide} className="cursor-pointer">
                      <PlusCircle className="mr-2 size-4 text-primary" />
                      Add New Slide ({realBanners.length}/5)
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => router.push('/admin/cms/banners')}
                    className="cursor-pointer"
                  >
                    <Settings className="mr-2 size-4 text-muted-foreground" />
                    Manage All Banners
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}

          <span className="uppercase tracking-[1.5px] text-base text-muted-foreground">
            discover
          </span>

          <h1 className="hero-v6-title font-logo">
            {brandName}
          </h1>

          <hr className="hero-v6-hr" />

          <p className="leading-[1.6] text-foreground/80">
            {description}
          </p>

          <Link href="/shop" className="hero-v6-cta">
            explore catalog
          </Link>
        </div>

        {/* Right 3D Coverflow Swiper */}
        <div className="w-full md:w-[58%] min-w-0">
          <Swiper
            className="hero-v6-swiper"
            modules={[Autoplay, EffectCoverflow, Pagination, Keyboard, Mousewheel]}
            effect="coverflow"
            grabCursor
            centeredSlides
            loop={activeBanners.length >= 3}
            autoplay={{ delay: 4000, disableOnInteraction: false, pauseOnMouseEnter: true }}
            noSwiping
            noSwipingClass="swiper-no-swiping"
            preventClicks={false}
            preventClicksPropagation={false}
            coverflowEffect={{
              rotate: 0,
              stretch: 0,
              depth: 100,
              modifier: 3,
              slideShadows: true,
            }}
            keyboard={{ enabled: true }}
            mousewheel={{ thresholdDelta: 70 }}
            pagination={{ clickable: true }}
            breakpoints={{
              640: { slidesPerView: 2 },
              768: { slidesPerView: 1 },
              1024: { slidesPerView: 2 },
              1560: { slidesPerView: 3 },
            }}
          >
            {activeBanners.map((slide, idx) => {
              const href = slide.primaryBtnLink || slide.link || '/shop';
              return (
                <SwiperSlide key={slide._id || idx}>
                  {isAdmin && (
                    <div
                      className="swiper-no-swiping absolute top-3 right-3 z-30"
                      onPointerDown={(e) => e.stopPropagation()}
                      onMouseDown={(e) => e.stopPropagation()}
                      onTouchStart={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-label="Slide admin actions"
                            title="Edit / Delete Slide"
                            className="swiper-no-swiping flex items-center justify-center size-8 rounded-full bg-background/95 backdrop-blur-sm border border-border/70 text-foreground hover:bg-primary hover:text-primary-foreground shadow-md transition-colors cursor-pointer"
                          >
                            <MoreVertical className="size-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48 z-[60]">
                          <DropdownMenuItem
                            onClick={() => openEditSlide(slide)}
                            className="cursor-pointer"
                          >
                            <Edit className="mr-2 size-4 text-primary" />
                            Edit Slide
                          </DropdownMenuItem>
                          {canAddMoreSlides && (
                            <DropdownMenuItem onClick={openNewSlide} className="cursor-pointer">
                              <PlusCircle className="mr-2 size-4 text-primary" />
                              Add New Slide ({realBanners.length}/5)
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => handleDeleteSlide(slide)}
                            className="cursor-pointer text-destructive focus:text-destructive"
                          >
                            <Trash2 className="mr-2 size-4" />
                            Delete Slide
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  )}

                  <Image
                    src={slide.image || '/placeholder.png'}
                    alt={slide.title || brandName}
                    fill
                    sizes="(max-width: 768px) 80vw, 320px"
                    className="object-cover"
                    priority={idx < 2}
                  />

                  <div
                    className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent"
                    aria-hidden="true"
                  />

                  <div className="hero-v6-slide-content relative z-10 w-full">
                    <h2 className="hero-v6-slide-title">
                      {slide.title || 'Corporate Collection'}
                    </h2>
                    {slide.subtitle && (
                      <p className="hero-v6-slide-desc">{slide.subtitle}</p>
                    )}
                    <Link href={href} className="hero-v6-slide-btn">
                      {slide.primaryBtnText || 'explore'}
                    </Link>
                  </div>
                </SwiperSlide>
              );
            })}
          </Swiper>
        </div>
      </div>

      {/* Inline Slide Edit / Add Modal */}
      <Dialog open={slideModalOpen} onOpenChange={setSlideModalOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingSlideId ? 'Edit Hero Slide' : 'Add New Hero Slide'}</DialogTitle>
            <DialogDescription>
              Update slide image, title, description, and explore link directly from the storefront.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveSlide} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label>Slide Image</Label>
                <span className="text-[11px] font-medium text-muted-foreground">
                  Recommended Ratio: 2:3 Portrait (800×1200px)
                </span>
              </div>
              <ImageUpload
                value={slideForm.image || ''}
                onUpload={(url: string) => setSlideForm({ ...slideForm, image: url || '' })}
                folder="banners"
              />
              <Input
                placeholder="Or paste image URL (https://...)"
                value={slideForm.image}
                onChange={(e) => setSlideForm({ ...slideForm, image: e.target.value })}
                className="mt-2"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Slide Title</Label>
              <Input
                placeholder="e.g. Executive Gift Sets"
                value={slideForm.title}
                onChange={(e) => setSlideForm({ ...slideForm, title: e.target.value })}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                rows={3}
                placeholder="Short slide description..."
                value={slideForm.subtitle}
                onChange={(e) => setSlideForm({ ...slideForm, subtitle: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Button Text</Label>
                <Input
                  value={slideForm.primaryBtnText}
                  onChange={(e) => setSlideForm({ ...slideForm, primaryBtnText: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Button Link</Label>
                <Input
                  value={slideForm.primaryBtnLink}
                  onChange={(e) => setSlideForm({ ...slideForm, primaryBtnLink: e.target.value })}
                />
              </div>
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSlideModalOpen(false)}
                disabled={savingSlide}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingSlide}>
                {savingSlide ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Save className="mr-2 size-4" />}
                Save Slide
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Inline Hero Left Text Edit Modal */}
      <Dialog open={heroTextModalOpen} onOpenChange={setHeroTextModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Hero Heading & Description</DialogTitle>
            <DialogDescription>
              Update the storefront hero heading and description directly.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveHeroText} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Heading / Brand Name</Label>
              <Input
                value={heroTextForm.brandName}
                onChange={(e) => setHeroTextForm({ ...heroTextForm, brandName: e.target.value })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                rows={4}
                value={heroTextForm.siteDescription}
                onChange={(e) => setHeroTextForm({ ...heroTextForm, siteDescription: e.target.value })}
              />
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setHeroTextModalOpen(false)}
                disabled={savingHeroText}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingHeroText}>
                {savingHeroText ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Save className="mr-2 size-4" />}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
