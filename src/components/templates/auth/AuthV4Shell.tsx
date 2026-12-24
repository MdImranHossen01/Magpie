/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { Logo } from '@/components/ui/logo';
import { useSettings } from '@/components/SettingsProvider';

interface AuthV4ShellProps {
  mode: 'login' | 'register';
  title: string;
  subtitle?: string;
  wide?: boolean;
  children: React.ReactNode;
}

export function AuthV4Shell({ mode, title, subtitle, wide = false, children }: AuthV4ShellProps) {
  const settings = useSettings();
  const brandName = settings?.brandName || process.env.NEXT_PUBLIC_STORE_NAME || 'our store';

  const bannerSrc =
    mode === 'register' ? '/assets/register_banner_v2.webp' : '/assets/login_banner_v2.webp';
  const bannerHeading =
    mode === 'register' ? 'Join Our Community' : 'Discover the Best Deals';
  const bannerDescription =
    mode === 'register'
      ? `Create an account at ${brandName} today to enjoy a personalized shopping experience and exclusive member benefits.`
      : `Join ${brandName} today and get access to exclusive offers, personalized recommendations, and a seamless shopping experience.`;

  return (
    <main className="relative min-h-screen bg-background text-foreground font-body">
      {/* Left Side: Fixed Split Image Banner (Desktop) */}
      <motion.div
        initial={{ opacity: 0, x: -40 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        className="fixed inset-y-0 left-0 hidden w-1/2 bg-muted lg:block overflow-hidden"
      >
        <Image
          src={bannerSrc}
          alt={mode === 'register' ? 'Register Banner' : 'Login Banner'}
          fill
          priority
          unoptimized
          className="object-cover brightness-[0.82] contrast-[1.08]"
          sizes="50vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-foreground/80 via-foreground/25 to-transparent dark:from-background/85 dark:via-background/30 flex flex-col justify-end p-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.6 }}
            className="space-y-3"
          >
            <h2 className="text-4xl font-bold text-background dark:text-foreground font-logo tracking-tight">
              {bannerHeading}
            </h2>
            <p className="text-base md:text-lg text-background/85 dark:text-foreground/85 max-w-md leading-relaxed">
              {bannerDescription}
            </p>
          </motion.div>
        </div>
      </motion.div>

      {/* Right Side: Form Panel */}
      <div className="flex flex-col p-6 md:p-10 bg-background lg:ml-[50%] min-h-screen">
        <div className="flex justify-center md:justify-start mb-8">
          <Logo />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.15 }}
          className="flex flex-1 items-center justify-center"
        >
          <div className={`w-full ${wide ? 'max-w-lg py-4' : 'max-w-sm'} space-y-6`}>
            <div className="space-y-2 text-center">
              <h1 className="text-3xl font-bold tracking-tight text-foreground">{title}</h1>
              {subtitle && (
                <p className="text-sm text-muted-foreground">{subtitle}</p>
              )}
            </div>

            {children}
          </div>
        </motion.div>
      </div>
    </main>
  );
}
