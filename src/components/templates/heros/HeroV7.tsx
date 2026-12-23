/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ChevronDown, Sparkles, ArrowRight } from 'lucide-react';
import { useSettings } from '@/components/SettingsProvider';

interface HeroV7Props {
  banners?: any[];
  onSlideChange?: (index: number) => void;
}

export default function HeroV7({ banners = [], onSlideChange }: HeroV7Props) {
  const settings = useSettings();
  const [activeIndex, setActiveIndex] = useState(0);
  const [mounted, setMounted] = useState(false);

  const validBanners = Array.isArray(banners) && banners.length > 0 ? banners : [];
  const activeBanner = validBanners[activeIndex] || null;

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 80);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (validBanners.length <= 1) return;
    const interval = setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % validBanners.length;
        onSlideChange?.(next);
        return next;
      });
    }, 6000);
    return () => clearInterval(interval);
  }, [validBanners.length, onSlideChange]);

  const brandName = settings?.brandName || process.env.NEXT_PUBLIC_STORE_NAME || 'Store';
  const headline =
    activeBanner?.title?.trim() ||
    `Future of ${brandName}`;
  const subtitle =
    activeBanner?.subtitle?.trim() ||
    activeBanner?.description?.trim() ||
    settings?.siteDescription ||
    'Curated next-generation collections crafted for seamless style, reliability, and fast nationwide delivery.';
  const primaryHref = activeBanner?.primaryBtnLink || activeBanner?.link || '/shop';
  const primaryLabel = activeBanner?.primaryBtnText || 'Explore Shop';
  const secondaryHref = activeBanner?.secondaryBtnLink || '/contact';
  const secondaryLabel = activeBanner?.secondaryBtnText || 'Learn More';
  const bgImage = activeBanner?.image || activeBanner?.desktopImage || '';

  const handleScrollDown = () => {
    if (typeof window !== 'undefined') {
      window.scrollBy({ top: Math.round(window.innerHeight * 0.78), behavior: 'smooth' });
    }
  };

  return (
    <section className="relative min-h-[76vh] md:min-h-[85vh] w-full flex items-center justify-center overflow-hidden bg-background text-foreground font-body border-b border-primary/15">
      {/* Subtle CMS Banner Background Blend (if banner image exists) */}
      {bgImage && (
        <div className="absolute inset-0 z-0 pointer-events-none">
          <Image
            src={bgImage}
            alt={headline}
            fill
            priority
            sizes="100vw"
            className="object-cover opacity-20 dark:opacity-25 scale-105 transition-all duration-1000"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/85 via-background/70 to-background" />
        </div>
      )}

      {/* Ambient Blurred Glow Orbs (Theme-Relative) */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute top-12 left-8 w-72 h-72 md:w-96 md:h-96 bg-primary/15 rounded-full blur-3xl" />
        <div className="absolute bottom-10 right-8 w-64 h-64 md:w-80 md:h-80 bg-accent/15 rounded-full blur-3xl" />
        <div className="absolute top-1/3 right-1/4 w-56 h-56 bg-primary/10 rounded-full blur-3xl" />

        {/* Signature Futuristic 12x12 Decorative Grid */}
        <div className="absolute inset-0 grid grid-cols-12 opacity-[0.06] pointer-events-none">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={`col-${i}`} className="border-r border-primary" />
          ))}
        </div>
        <div className="absolute inset-0 grid grid-rows-12 opacity-[0.06] pointer-events-none">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={`row-${i}`} className="border-b border-primary" />
          ))}
        </div>
      </div>

      {/* Main Centerpiece Content */}
      <div className="container mx-auto px-6 py-16 md:py-24 relative z-10">
        <div
          className={`flex flex-col items-center text-center max-w-4xl mx-auto transition-all duration-700 ${
            mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'
          }`}
        >
          {/* Futuristic Pill Eyebrow */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/25 text-primary text-xs font-bold uppercase tracking-widest mb-6 backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{activeBanner?.badge || brandName}</span>
          </div>

          {/* Glowing Gradient Headline */}
          <div className="relative mb-5">
            <div className="absolute inset-0 bg-primary/20 rounded-full blur-3xl pointer-events-none" />
            <h1 className="relative text-4xl sm:text-6xl md:text-7xl lg:text-8xl font-black tracking-tight bg-gradient-to-r from-primary via-foreground to-primary/70 bg-clip-text text-transparent pb-2 leading-[1.08] font-logo">
              {headline}
            </h1>
          </div>

          {/* Subtitle */}
          <p className="text-base sm:text-xl md:text-2xl text-muted-foreground max-w-2xl mb-9 leading-relaxed">
            {subtitle}
          </p>

          {/* Dual FutureNav CTA Buttons */}
          <div className="flex items-center justify-center gap-4 flex-wrap">
            <div className="relative group">
              <div className="absolute -inset-0.5 bg-gradient-to-r from-primary/70 to-accent/70 rounded-xl blur opacity-75 group-hover:opacity-100 transition-all duration-500" />
              <Link
                href={primaryHref}
                className="relative z-10 px-7 py-3.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-sm md:text-base font-bold flex items-center justify-center gap-2 transition-all duration-300 transform group-hover:scale-105 group-active:scale-95 shadow-lg"
              >
                <span>{primaryLabel}</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>

            <Link
              href={secondaryHref}
              className="px-7 py-3.5 bg-card/40 backdrop-blur-md border border-primary/35 rounded-xl text-primary text-sm md:text-base font-semibold flex items-center justify-center gap-2 hover:bg-primary/10 hover:border-primary/60 transition-all duration-300"
            >
              {secondaryLabel}
            </Link>
          </div>

          {/* Slide Dots when Multiple CMS Banners Exist */}
          {validBanners.length > 1 && (
            <div className="flex items-center justify-center gap-2 mt-10">
              {validBanners.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setActiveIndex(idx);
                    onSlideChange?.(idx);
                  }}
                  aria-label={`Go to slide ${idx + 1}`}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    idx === activeIndex
                      ? 'w-8 bg-primary shadow-sm shadow-primary/50'
                      : 'w-2 bg-primary/30 hover:bg-primary/60'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bouncing Down Arrow */}
      <button
        type="button"
        onClick={handleScrollDown}
        aria-label="Scroll to content"
        className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 animate-bounce text-primary/80 hover:text-primary transition-colors p-2"
      >
        <ChevronDown className="w-6 h-6" />
      </button>
    </section>
  );
}
