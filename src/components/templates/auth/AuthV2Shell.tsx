/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useSettings } from '@/components/SettingsProvider';

interface AuthV2ShellProps {
  title: string;
  subtitle?: string;
  wide?: boolean;
  children: React.ReactNode;
}

// Curated high-res Unsplash photos (corporate gifting, luxury packaging, stationery, lifestyle, architecture)
const WALL_IMAGES = [
  'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=400&q=70',
  'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=400&q=70',
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=400&q=70',
  'https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=400&q=70',
  'https://images.unsplash.com/photo-1513885535751-8b9238bd345a?auto=format&fit=crop&w=400&q=70',
  'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=400&q=70',
  'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=400&q=70',
  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=400&q=70',
  'https://images.unsplash.com/photo-1560343090-f0409e92791a?auto=format&fit=crop&w=400&q=70',
  'https://images.unsplash.com/photo-1586495777744-4413f21062fa?auto=format&fit=crop&w=400&q=70',
  'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=400&q=70',
  'https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=400&q=70',
  'https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=400&q=70',
  'https://images.unsplash.com/photo-1491553895911-0055eca6402d?auto=format&fit=crop&w=400&q=70',
  'https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=400&q=70',
  'https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=400&q=70',
  'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=400&q=70',
  'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=400&q=70',
];

const COLUMN_CONFIGS = [
  { duration: 42, fromY: -200, toY: -700 },
  { duration: 45, fromY: -850, toY: -1200 },
  { duration: 56, fromY: -900, toY: -1750 },
  { duration: 45, fromY: -1150, toY: -1650 },
  { duration: 51, fromY: -1000, toY: -1850 },
  { duration: 39, fromY: -800, toY: -1750 },
  { duration: 42, fromY: -1200, toY: -1950 },
  { duration: 56, fromY: -750, toY: -1400 },
  { duration: 34, fromY: -900, toY: -1650 },
  { duration: 48, fromY: -1100, toY: -1550 },
];

const TILES_PER_COLUMN = 22;

const AUTH_V2_CSS = `
.auth-v2-root {
  position: relative;
  min-height: 100vh;
  width: 100%;
  background: #000;
  color: #fff;
  overflow: hidden;
}

.auth-v2-wall {
  position: fixed;
  inset: 0;
  display: flex;
  width: 100%;
  height: 100%;
  overflow: hidden;
  z-index: 0;
}

.auth-v2-col {
  width: 10%;
  flex-shrink: 0;
  will-change: transform;
}

@media (max-width: 768px) {
  .auth-v2-col {
    width: 20%;
  }
  .auth-v2-col:nth-child(n + 6) {
    display: none;
  }
}

.auth-v2-tile {
  width: 100%;
  height: 150px;
  position: relative;
  background-repeat: no-repeat;
  background-position: center center;
  background-size: cover;
  box-shadow: -1px 1px 0 1px rgba(0, 0, 0, 1) inset, 0 0 50px rgba(0, 0, 0, 0.5) inset;
}

.auth-v2-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.72);
  box-shadow: 0 0 500px #000 inset, 0 0 300px #000 inset, 0 0 200px #000 inset;
  z-index: 1;
  pointer-events: none;
}

.auth-v2-stage {
  position: relative;
  z-index: 2;
  min-height: 100vh;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 5.5rem 1rem 3.5rem;
}

.auth-v2-modal {
  position: relative;
  width: 100%;
  max-width: 340px;
  background: rgba(0, 0, 0, 0.78);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border-radius: 6px;
  box-shadow: 0 0 18px rgba(0, 0, 0, 0.9), 0 0 0 1px rgba(255, 255, 255, 0.1) inset;
  padding: 0 1.5rem 1.75rem;
  color: #fff;
}

.auth-v2-modal.auth-v2-wide {
  max-width: 520px;
}

.auth-v2-circle {
  background: #0d0d0d;
  width: 112px;
  height: 112px;
  border-radius: 50%;
  position: relative;
  left: 50%;
  overflow: hidden;
  transform: translate(-50%, -50%);
  margin-bottom: -44px;
  box-shadow: 0 0 12px #0a0a0a, 0 0 0 2px rgba(255, 255, 255, 0.14);
  display: flex;
  align-items: center;
  justify-content: center;
}

.auth-v2-title {
  margin: 0 0 0.35rem;
  text-align: center;
  color: #fff;
  font-size: 1.75rem;
  font-weight: 700;
  text-shadow: 0 0 10px rgba(0, 0, 0, 0.35);
  letter-spacing: 1px;
}

.auth-v2-subtitle {
  text-align: center;
  font-size: 0.78rem;
  color: rgba(255, 255, 255, 0.65);
  margin-bottom: 1.25rem;
}

/* Scope form inputs & labels inside AuthV2 modal */
.auth-v2-form label {
  color: rgba(255, 255, 255, 0.85) !important;
  font-size: 0.8rem;
}

.auth-v2-form input,
.auth-v2-form [data-slot="select-trigger"] {
  background: rgba(0, 0, 0, 0.38) !important;
  color: #fff !important;
  border: 1px solid rgba(255, 255, 255, 0.15) !important;
  border-radius: 4px !important;
  box-shadow: inset 0 -5px 45px rgba(100, 100, 100, 0.2), 0 1px 1px rgba(255, 255, 255, 0.18) !important;
  transition: box-shadow 0.4s ease, border-color 0.3s ease;
}

.auth-v2-form input::placeholder {
  color: rgba(255, 255, 255, 0.45) !important;
}

.auth-v2-form input:focus,
.auth-v2-form [data-slot="select-trigger"]:focus {
  border-color: var(--primary) !important;
  box-shadow: inset 0 -5px 45px rgba(100, 100, 100, 0.4), 0 0 0 1px var(--primary) !important;
}

.auth-v2-form button[type="submit"] {
  background: transparent !important;
  border: 2px solid #fff !important;
  color: #fff !important;
  border-radius: 9999px !important;
  transition: all 0.25s ease !important;
}

.auth-v2-form button[type="submit"]:hover {
  background: var(--primary) !important;
  border-color: var(--primary) !important;
  color: var(--primary-foreground) !important;
}

.auth-v2-footer {
  position: relative;
  z-index: 2;
  margin-top: 1.5rem;
  text-align: center;
  text-transform: uppercase;
  font-size: 10px;
  letter-spacing: 1px;
  color: rgba(255, 255, 255, 0.65);
}

.auth-v2-footer a {
  color: #fff;
  text-decoration: none;
  font-weight: 700;
}

.auth-v2-footer a:hover {
  text-decoration: underline;
}
`;

export function AuthV2Shell({ title, subtitle, wide, children }: AuthV2ShellProps) {
  const settings = useSettings();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const modalRef = useRef<HTMLDivElement | null>(null);

  const brandName = settings?.brandName || process.env.NEXT_PUBLIC_STORE_NAME || 'MAGPIE';
  const logoUrl = settings?.logoUrl;

  useEffect(() => {
    let ctx: any;
    let cancelled = false;

    (async () => {
      try {
        const gsapMod = await import('gsap');
        if (cancelled || !rootRef.current) return;
        const gsap = gsapMod.default || gsapMod;

        ctx = gsap.context(() => {
          COLUMN_CONFIGS.forEach((col, idx) => {
            const el = rootRef.current?.querySelector(`.auth-v2-col-${idx}`);
            if (!el) return;
            gsap.fromTo(
              el,
              { y: col.fromY },
              {
                y: col.toY,
                duration: col.duration,
                ease: 'none',
                repeat: -1,
                yoyo: true,
              }
            );
          });

          if (modalRef.current) {
            gsap.fromTo(
              modalRef.current,
              { scale: 0.75, autoAlpha: 0 },
              { scale: 1, autoAlpha: 1, duration: 0.9, ease: 'elastic.out(1, 0.75)' }
            );
          }
        }, rootRef);
      } catch {
        // Fallback: ensure modal is visible if GSAP fails
        if (modalRef.current) {
          modalRef.current.style.opacity = '1';
        }
      }
    })();

    return () => {
      cancelled = true;
      ctx?.revert?.();
    };
  }, []);

  return (
    <div ref={rootRef} className="auth-v2-root">
      <style dangerouslySetInnerHTML={{ __html: AUTH_V2_CSS }} />

      {/* 10-Column Animated Parallax Photo Wall */}
      <div className="auth-v2-wall" aria-hidden="true">
        {COLUMN_CONFIGS.map((_, colIdx) => (
          <div key={colIdx} className={`auth-v2-col auth-v2-col-${colIdx}`}>
            {Array.from({ length: TILES_PER_COLUMN }).map((__, tileIdx) => {
              const imgUrl =
                WALL_IMAGES[(colIdx * 7 + tileIdx) % WALL_IMAGES.length];
              return (
                <div
                  key={tileIdx}
                  className="auth-v2-tile"
                  style={{ backgroundImage: `url("${imgUrl}")` }}
                />
              );
            })}
          </div>
        ))}
      </div>

      {/* Vignette Mask */}
      <div className="auth-v2-mask" aria-hidden="true" />

      {/* Centered Elastic Modal */}
      <div className="auth-v2-stage">
        <div
          ref={modalRef}
          className={`auth-v2-modal ${wide ? 'auth-v2-wide' : ''}`}
        >
          {/* Overlapping Top Circular Store Logo */}
          <Link href="/" className="auth-v2-circle" aria-label={brandName}>
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoUrl}
                alt={brandName}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-2xl font-black tracking-tight text-white font-logo">
                {brandName.slice(0, 2).toUpperCase()}
              </span>
            )}
          </Link>

          <h1 className="auth-v2-title font-logo">{title}</h1>
          {subtitle && <p className="auth-v2-subtitle">{subtitle}</p>}

          <div className="auth-v2-form">{children}</div>
        </div>

        <div className="auth-v2-footer">
          <Link href="/">{brandName}</Link> &middot; Secure Account Portal
        </div>
      </div>
    </div>
  );
}
