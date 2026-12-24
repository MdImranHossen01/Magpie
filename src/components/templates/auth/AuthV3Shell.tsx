/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React from 'react';
import Link from 'next/link';
import { Logo } from '@/components/ui/logo';

interface AuthV3ShellProps {
  title: string;
  subtitle?: string;
  wide?: boolean;
  children: React.ReactNode;
}

const AUTH_V3_CSS = `
.auth-v3-root {
  --v3-surface: var(--foreground);
  --v3-ink: var(--background);
}

.dark .auth-v3-root {
  --v3-surface: var(--background);
  --v3-ink: var(--foreground);
}

.auth-v3-form label {
  color: color-mix(in srgb, var(--v3-ink) 88%, transparent) !important;
  font-size: 0.85rem;
  font-weight: 500;
  letter-spacing: 0.3px;
}

.auth-v3-form input,
.auth-v3-form [data-slot="select-trigger"] {
  background: color-mix(in srgb, var(--v3-ink) 8%, transparent) !important;
  color: var(--v3-ink) !important;
  border: 1px solid color-mix(in srgb, var(--v3-ink) 16%, transparent) !important;
  border-radius: 5px !important;
  font-size: 0.875rem;
  transition: border-color 0.25s ease, background-color 0.25s ease, box-shadow 0.25s ease;
}

.auth-v3-form input::placeholder {
  color: color-mix(in srgb, var(--v3-ink) 50%, transparent) !important;
}

.auth-v3-form input:focus,
.auth-v3-form [data-slot="select-trigger"]:focus {
  background: color-mix(in srgb, var(--v3-ink) 12%, transparent) !important;
  border-color: var(--primary) !important;
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--primary) 30%, transparent) !important;
}

.auth-v3-form button[type="submit"] {
  background: var(--v3-ink) !important;
  color: var(--v3-surface) !important;
  border: none !important;
  border-radius: 6px !important;
  font-weight: 600 !important;
  letter-spacing: 0.4px;
  transition: opacity 0.2s ease, transform 0.2s ease, background-color 0.2s ease, color 0.2s ease !important;
}

.auth-v3-form button[type="submit"]:hover:not(:disabled) {
  background: var(--primary) !important;
  color: var(--primary-foreground) !important;
  transform: translateY(-1px);
}

.auth-v3-form a {
  color: color-mix(in srgb, var(--v3-ink) 78%, transparent);
}

.auth-v3-form a:hover {
  color: var(--v3-ink);
}
`;

export function AuthV3Shell({ title, subtitle, wide = false, children }: AuthV3ShellProps) {
  return (
    <main className="auth-v3-root relative min-h-screen w-full overflow-hidden flex items-center justify-center bg-foreground text-background dark:bg-background dark:text-foreground px-4 py-14 font-body">
      <style dangerouslySetInnerHTML={{ __html: AUTH_V3_CSS }} />

      {/* Centered Stage with Two Floating Glassmorphism Orbs */}
      <div className={`relative w-full ${wide ? 'max-w-[520px]' : 'max-w-[400px]'}`}>
        {/* Top-Left Floating Gradient Orb */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -left-20 h-48 w-48 sm:h-52 sm:w-52 rounded-full bg-gradient-to-br from-primary via-primary/80 to-accent opacity-90 shadow-2xl"
        />

        {/* Bottom-Right Floating Gradient Orb */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -right-10 h-48 w-48 sm:h-52 sm:w-52 rounded-full bg-gradient-to-tr from-accent via-primary/70 to-secondary opacity-85 shadow-2xl"
        />

        {/* Frosted Glassmorphism Card */}
        <div className="relative z-10 w-full rounded-[10px] bg-background/12 dark:bg-foreground/12 backdrop-blur-xl border-2 border-background/15 dark:border-foreground/15 shadow-2xl px-7 py-9 sm:px-9 sm:py-11">
          <div className="flex justify-center mb-5">
            <Link href="/" aria-label="Home" className="inline-flex items-center">
              <Logo
                showText={false}
                imageClassName="!size-16 sm:!size-20 rounded-full border-2 border-background/25 dark:border-foreground/25 bg-background/95 dark:bg-card p-1.5 shadow-lg overflow-hidden"
                sizes="80px"
              />
            </Link>
          </div>

          <h1 className="text-center text-2xl sm:text-[30px] font-semibold tracking-wide leading-tight text-background dark:text-foreground">
            {title}
          </h1>

          {subtitle && (
            <p className="mt-1.5 mb-7 text-center text-xs sm:text-sm text-background/70 dark:text-foreground/70">
              {subtitle}
            </p>
          )}

          <div className="auth-v3-form">{children}</div>
        </div>
      </div>
    </main>
  );
}
