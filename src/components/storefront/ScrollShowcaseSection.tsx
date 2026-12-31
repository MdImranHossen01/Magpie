/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { MoreVertical, Edit, Eye, EyeOff, Loader2, Save, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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

export interface ScrollShowcaseConfig {
  enabled?: boolean;
  headerLine1?: string;
  headerLine2?: string;
  stickyPrefix?: string;
  items?: string[];
  outroText?: string;
  ctaText?: string;
  ctaLink?: string;
}

const DEFAULT_ITEMS = [
  'design.',
  'engrave.',
  'emboss.',
  'customize.',
  'curate.',
  'source.',
  'print.',
  'prototype.',
  'personalize.',
  'package.',
  'brand.',
  'craft.',
  'gift.',
  'impress.',
  'celebrate.',
  'deliver.',
  'elevate.',
  'scale.',
  'make it yours.',
];

const DEFAULT_CONFIG: Required<ScrollShowcaseConfig> = {
  enabled: true,
  headerLine1: 'we can',
  headerLine2: 'brand it.',
  stickyPrefix: 'we can',
  items: DEFAULT_ITEMS,
  outroText: 'ready?',
  ctaText: 'Request a Quotation',
  ctaLink: '/request-quotation',
};

const SCROLL_SHOWCASE_CSS = `
.ss-root {
  --ss-start: 0;
  --ss-end: 360;
  --ss-lightness: 58%;
  --ss-chroma: 0.24;
  --ss-font-size-min: 14;
  --ss-font-size-max: 20;
  --ss-font-ratio-min: 1.1;
  --ss-font-ratio-max: 1.33;
  --ss-font-width-min: 375;
  --ss-font-width-max: 1500;
  position: relative;
  width: 100%;
  overflow-x: clip;
  background: transparent;
  color: var(--foreground);
}

.dark .ss-root {
  --ss-lightness: 75%;
  --ss-chroma: 0.28;
}

.ss-grid-bg {
  --ss-grid-size: 45px;
  --ss-grid-line: color-mix(in srgb, var(--foreground) 12%, transparent);
  position: absolute;
  inset: 0;
  background:
    linear-gradient(90deg, var(--ss-grid-line) 1px, transparent 1px var(--ss-grid-size)) 50% 50% / var(--ss-grid-size) var(--ss-grid-size),
    linear-gradient(var(--ss-grid-line) 1px, transparent 1px var(--ss-grid-size)) 50% 50% / var(--ss-grid-size) var(--ss-grid-size);
  -webkit-mask-image: linear-gradient(-20deg, transparent 25%, white 75%);
  mask-image: linear-gradient(-20deg, transparent 25%, white 75%);
  pointer-events: none;
  z-index: 0;
}

.ss-fluid {
  --ss-fluid-min: calc(var(--ss-font-size-min) * pow(var(--ss-font-ratio-min), var(--ss-font-level, 0)));
  --ss-fluid-max: calc(var(--ss-font-size-max) * pow(var(--ss-font-ratio-max), var(--ss-font-level, 0)));
  --ss-fluid-preferred: calc((var(--ss-fluid-max) - var(--ss-fluid-min)) / (var(--ss-font-width-max) - var(--ss-font-width-min)));
  --ss-fluid-type: clamp(
    (var(--ss-fluid-min) / 16) * 1rem,
    ((var(--ss-fluid-min) / 16) * 1rem) - (((var(--ss-fluid-preferred) * var(--ss-font-width-min)) / 16) * 1rem) + (var(--ss-fluid-preferred) * 100vi),
    (var(--ss-fluid-max) / 16) * 1rem
  );
  font-size: var(--ss-fluid-type);
}

.ss-header {
  position: relative;
  z-index: 1;
  min-height: 68vh;
  display: flex;
  align-items: center;
  width: 100%;
  padding-inline: clamp(1.5rem, 6vw, 5rem);
}

.ss-header h2 {
  --ss-font-size-min: 24;
  --ss-font-level: 8;
  text-wrap: pretty;
  line-height: 0.85;
  font-weight: 800;
  letter-spacing: -0.03em;
  margin: 0;
  background: linear-gradient(
    var(--foreground) 60%,
    color-mix(in srgb, var(--background) 35%, var(--foreground))
  );
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.ss-content {
  position: relative;
  z-index: 1;
  --ss-font-level: 6;
  display: flex;
  line-height: 1.25;
  width: 100%;
  padding-inline: clamp(1.25rem, 6vw, 5rem);
}

.ss-sticky-prefix {
  position: sticky;
  top: calc(50% - 0.5lh);
  font-size: inherit;
  margin: 0;
  display: inline-block;
  height: fit-content;
  font-weight: 600;
  white-space: nowrap;
  background: linear-gradient(
    var(--foreground) 50%,
    color-mix(in srgb, var(--background) 25%, var(--foreground))
  );
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.ss-list {
  --ss-step: calc((var(--ss-end) - var(--ss-start)) / max(1, (var(--count) - 1)));
  font-weight: 600;
  padding-inline: 0;
  margin: 0;
  list-style-type: none;
}

.ss-item {
  scroll-snap-align: center;
}

.ss-item:not(:last-of-type) {
  color: oklch(
    var(--ss-lightness) var(--ss-chroma)
      calc(var(--ss-start) + (var(--ss-step) * var(--i)))
  );
}

.ss-item:last-of-type {
  background: linear-gradient(
    var(--foreground) 50%,
    color-mix(in srgb, var(--background) 25%, var(--foreground))
  );
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

@supports (animation-timeline: scroll()) and (animation-range: 0% 100%) {
  .ss-root[data-animate='true'] .ss-item {
    opacity: 0.2;
    animation-name: ss-brighten;
    animation-fill-mode: both;
    animation-timing-function: linear;
    animation-range: cover calc(50% - 1lh) calc(50% + 1lh);
    animation-timeline: view();
  }

  .ss-root[data-animate='true'] .ss-item:first-of-type {
    --ss-start-opacity: 1;
  }

  .ss-root[data-animate='true'] .ss-item:last-of-type {
    --ss-brightness: 1;
    --ss-end-opacity: 1;
  }

  @keyframes ss-brighten {
    0% {
      opacity: var(--ss-start-opacity, 0.2);
    }
    50% {
      opacity: 1;
      filter: brightness(var(--ss-brightness, 1.2));
    }
    100% {
      opacity: var(--ss-end-opacity, 0.2);
    }
  }
}

.ss-outro {
  position: relative;
  z-index: 1;
  min-height: 60vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.75rem;
  width: 100%;
  padding-inline: 1.5rem;
  text-align: center;
}

@media (max-width: 768px) {
  .ss-header {
    min-height: auto;
    padding-block: 2rem 1.5rem;
  }
  .ss-content {
    padding-block: 0.5rem 1rem;
  }
  .ss-outro {
    min-height: auto;
    padding-block: 2rem 2.25rem;
    gap: 1rem;
  }
}

.ss-outro h3 {
  --ss-font-level: 6;
  font-weight: 700;
  margin: 0;
  background: linear-gradient(
    var(--foreground) 50%,
    color-mix(in srgb, var(--background) 25%, var(--foreground))
  );
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
`;

export function ScrollShowcaseSection({
  initialConfig,
}: {
  initialConfig?: ScrollShowcaseConfig;
}) {
  const router = useRouter();
  const { data: session } = useSession();
  const listRef = useRef<HTMLUListElement | null>(null);

  const role = (session?.user as any)?.role;
  const isAdmin = Boolean(
    role && ['admin', 'super_admin', 'manager', 'moderator'].includes(role)
  );

  const [config, setConfig] = useState<Required<ScrollShowcaseConfig>>(() => ({
    enabled: initialConfig?.enabled ?? DEFAULT_CONFIG.enabled,
    headerLine1: initialConfig?.headerLine1 || DEFAULT_CONFIG.headerLine1,
    headerLine2: initialConfig?.headerLine2 || DEFAULT_CONFIG.headerLine2,
    stickyPrefix: initialConfig?.stickyPrefix || DEFAULT_CONFIG.stickyPrefix,
    items:
      Array.isArray(initialConfig?.items) && initialConfig.items.length > 0
        ? initialConfig.items
        : DEFAULT_CONFIG.items,
    outroText: initialConfig?.outroText || DEFAULT_CONFIG.outroText,
    ctaText: initialConfig?.ctaText ?? DEFAULT_CONFIG.ctaText,
    ctaLink: initialConfig?.ctaLink || DEFAULT_CONFIG.ctaLink,
  }));

  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    enabled: config.enabled,
    headerLine1: config.headerLine1,
    headerLine2: config.headerLine2,
    stickyPrefix: config.stickyPrefix,
    itemsText: config.items.join('\n'),
    outroText: config.outroText,
    ctaText: config.ctaText,
    ctaLink: config.ctaLink,
  });

  // GSAP ScrollTrigger fallback for browsers without CSS animation-timeline: view()
  useEffect(() => {
    if (!config.enabled || typeof window === 'undefined') return;
    const supportsCSS =
      typeof CSS !== 'undefined' &&
      CSS.supports('(animation-timeline: scroll()) and (animation-range: 0% 100%)');
    if (supportsCSS) return;

    let ctx: any;
    let cancelled = false;

    (async () => {
      try {
        const gsapMod = await import('gsap');
        const stMod = await import('gsap/ScrollTrigger');
        if (cancelled || !listRef.current) return;

        const gsap = gsapMod.default || gsapMod;
        const ScrollTrigger = stMod.default || stMod.ScrollTrigger;
        gsap.registerPlugin(ScrollTrigger);

        ctx = gsap.context(() => {
          const items = Array.from(listRef.current?.querySelectorAll('li') || []);
          if (items.length < 2) return;

          gsap.set(items, { opacity: (i: number) => (i !== 0 ? 0.2 : 1) });

          const dimmer = gsap
            .timeline()
            .to(items.slice(1), { opacity: 1, stagger: 0.5 })
            .to(items.slice(0, items.length - 1), { opacity: 0.2, stagger: 0.5 }, 0);

          ScrollTrigger.create({
            trigger: items[0],
            endTrigger: items[items.length - 1],
            start: 'center center',
            end: 'center center',
            animation: dimmer,
            scrub: 0.2,
          });
        }, listRef);
      } catch {
        // Ignore fallback failure
      }
    })();

    return () => {
      cancelled = true;
      ctx?.revert?.();
    };
  }, [config.enabled, config.items]);

  const openEditor = () => {
    setForm({
      enabled: config.enabled,
      headerLine1: config.headerLine1,
      headerLine2: config.headerLine2,
      stickyPrefix: config.stickyPrefix,
      itemsText: config.items.join('\n'),
      outroText: config.outroText,
      ctaText: config.ctaText,
      ctaLink: config.ctaLink,
    });
    setEditOpen(true);
  };

  const persistConfig = async (next: Required<ScrollShowcaseConfig>) => {
    setSaving(true);
    try {
      const getRes = await fetch('/api/settings');
      const current = getRes.ok ? await getRes.json() : {};
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...current,
          scrollShowcase: next,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to save scroll section');
      }
      setConfig(next);
      toast.success('Scroll showcase section updated!');
      setEditOpen(false);
      router.refresh();
    } catch (err: any) {
      toast.error(err?.message || 'Error saving scroll section');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedItems = form.itemsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    if (parsedItems.length < 2) {
      toast.error('Please enter at least 2 scrolling words (one per line)');
      return;
    }

    await persistConfig({
      enabled: form.enabled,
      headerLine1: form.headerLine1.trim() || DEFAULT_CONFIG.headerLine1,
      headerLine2: form.headerLine2.trim() || DEFAULT_CONFIG.headerLine2,
      stickyPrefix: form.stickyPrefix.trim() || DEFAULT_CONFIG.stickyPrefix,
      items: parsedItems,
      outroText: form.outroText.trim() || DEFAULT_CONFIG.outroText,
      ctaText: form.ctaText.trim(),
      ctaLink: form.ctaLink.trim() || '/request-quotation',
    });
  };

  const handleToggleVisibility = async () => {
    await persistConfig({
      ...config,
      enabled: !config.enabled,
    });
  };

  if (!config.enabled && !isAdmin) return null;

  return (
    <div className="ss-root border-y border-border/50" data-animate="true">
      <style dangerouslySetInnerHTML={{ __html: SCROLL_SHOWCASE_CSS }} />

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
                aria-label="Scroll section admin actions"
                title="Edit Scroll Section"
                className="flex items-center justify-center size-9 rounded-full bg-background/95 backdrop-blur-sm border border-border text-foreground hover:bg-primary hover:text-primary-foreground shadow-sm transition-colors cursor-pointer"
              >
                <MoreVertical className="size-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52 z-[60]">
              <DropdownMenuItem onClick={openEditor} className="cursor-pointer">
                <Edit className="mr-2 size-4 text-primary" />
                Edit Scroll Section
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
          {/* Intro Header */}
          <div className="ss-header">
            <h2 className="ss-fluid font-logo">
              {config.headerLine1}
              <br />
              {config.headerLine2}
            </h2>
          </div>

          {/* Sticky-Prefix Rainbow Scroll List */}
          <section className="ss-content ss-fluid">
            <h2 className="ss-sticky-prefix">
              <span aria-hidden="true">{config.stickyPrefix}&nbsp;</span>
              <span className="sr-only">
                {config.stickyPrefix} {config.items.join(' ')}
              </span>
            </h2>
            <ul
              ref={listRef}
              aria-hidden="true"
              className="ss-list"
              style={{ '--count': config.items.length } as React.CSSProperties}
            >
              {config.items.map((word, idx) => (
                <li
                  key={`${word}-${idx}`}
                  className="ss-item"
                  style={{ '--i': idx } as React.CSSProperties}
                >
                  {word}
                </li>
              ))}
            </ul>
          </section>

          {/* Closing Outro + CTA */}
          <div className="ss-outro">
            <h3 className="ss-fluid font-logo">{config.outroText}</h3>
            {config.ctaText && (
              <Link
                href={config.ctaLink || '/request-quotation'}
                className="inline-flex items-center gap-2 rounded-full bg-primary text-primary-foreground px-7 py-3 text-sm font-semibold uppercase tracking-wider hover:opacity-90 transition-opacity shadow-md"
              >
                {config.ctaText}
                <ArrowRight className="size-4" />
              </Link>
            )}
          </div>
        </>
      ) : (
        <div className="py-8 px-6 text-center text-sm text-muted-foreground">
          Scroll Showcase Section is currently hidden. Use the 3-dot menu to show or edit it.
        </div>
      )}

      {/* Inline Homepage Editor Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Scroll Showcase Section</DialogTitle>
            <DialogDescription>
              Customize the intro heading, sticky prefix, scrolling words, and closing CTA directly from the homepage.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Intro Line 1</Label>
                <Input
                  value={form.headerLine1}
                  onChange={(e) => setForm({ ...form, headerLine1: e.target.value })}
                  placeholder="we can"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Intro Line 2</Label>
                <Input
                  value={form.headerLine2}
                  onChange={(e) => setForm({ ...form, headerLine2: e.target.value })}
                  placeholder="brand it."
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Sticky Prefix (Left)</Label>
                <Input
                  value={form.stickyPrefix}
                  onChange={(e) => setForm({ ...form, stickyPrefix: e.target.value })}
                  placeholder="we can"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Closing Word</Label>
                <Input
                  value={form.outroText}
                  onChange={(e) => setForm({ ...form, outroText: e.target.value })}
                  placeholder="ready?"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label>Scrolling Words (one per line)</Label>
                <span className="text-xs text-muted-foreground">
                  {form.itemsText.split('\n').filter((l) => l.trim()).length} items
                </span>
              </div>
              <Textarea
                rows={8}
                value={form.itemsText}
                onChange={(e) => setForm({ ...form, itemsText: e.target.value })}
                placeholder={'design.\nengrave.\nemboss.\nmake it yours.'}
                className="font-mono text-sm"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>CTA Button Text (optional)</Label>
                <Input
                  value={form.ctaText}
                  onChange={(e) => setForm({ ...form, ctaText: e.target.value })}
                  placeholder="Request a Quotation"
                />
              </div>
              <div className="space-y-1.5">
                <Label>CTA Button Link</Label>
                <Input
                  value={form.ctaLink}
                  onChange={(e) => setForm({ ...form, ctaLink: e.target.value })}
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
    </div>
  );
}
