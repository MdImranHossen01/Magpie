/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import * as SocialIcons from '@/components/ui/social-icons';
import { Circle, Download, Mail, Phone } from 'lucide-react';
import { Logo } from '@/components/ui/logo';
import { useSettings } from '@/components/SettingsProvider';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

const socialIconMap: Record<string, any> = {
  facebook: SocialIcons.Facebook || Circle,
  twitter: SocialIcons.Twitter || SocialIcons.X || Circle,
  instagram: SocialIcons.Instagram || Circle,
  youtube: SocialIcons.Youtube || Circle,
  linkedin: SocialIcons.Linkedin || Circle,
  tiktok: SocialIcons.Tiktok || Circle,
  whatsapp: SocialIcons.Whatsapp || Circle,
};

export default function FooterV6() {
  const currentYear = new Date().getFullYear();
  const settings = useSettings();
  const socialLinks = settings?.socialLinks || {};
  const hasSocialLinks = Object.values(socialLinks).some((v) => v);

  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isStandaloneMode =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;
    setIsStandalone(isStandaloneMode);

    if ((window as any).__deferredInstallPrompt) {
      setDeferredPrompt((window as any).__deferredInstallPrompt);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      (window as any).__deferredInstallPrompt = e;
      setDeferredPrompt(e);
    };
    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    const promptEvent = deferredPrompt || (window as any).__deferredInstallPrompt;
    if (!promptEvent) {
      toast.info('To install, use your browser menu → Add to Home Screen.');
      return;
    }
    promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') toast.success('Thank you for installing our app!');
    (window as any).__deferredInstallPrompt = null;
    setDeferredPrompt(null);
  };

  const navLinks =
    settings?.footerNavigation && settings.footerNavigation.length > 0
      ? settings.footerNavigation
      : [
          { label: 'Shop All', href: '/shop' },
          { label: 'Services', href: '/services' },
          { label: 'Portfolio', href: '/portfolio' },
          { label: 'Request Quote', href: '/request-quotation' },
          { label: 'Contact', href: '/contact' },
        ];

  const brandName = settings?.brandName || process.env.NEXT_PUBLIC_STORE_NAME || 'MAGPIE';
  const contactEmail =
    settings?.contact?.email ||
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL ||
    (process.env.NEXT_PUBLIC_ROOT_DOMAIN ? `support@${process.env.NEXT_PUBLIC_ROOT_DOMAIN}` : '');
  const contactPhone = settings?.contact?.phone || process.env.NEXT_PUBLIC_SUPPORT_PHONE || '';

  return (
    <footer className="relative bg-card/80 backdrop-blur-xl border-t border-primary/25 text-foreground mt-8 overflow-hidden font-body">
      <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-primary/60 to-transparent pointer-events-none" />

      <div className="container mx-auto px-6 py-10">
        <div className="flex flex-col lg:flex-row justify-between items-center gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div className="relative group">
              <div className="absolute -inset-1 bg-primary/20 rounded-xl blur-sm opacity-60 group-hover:opacity-100 transition-opacity pointer-events-none" />
              <div className="relative">
                <Logo
                  imageClassName="size-8"
                  textClassName="text-lg font-bold bg-gradient-to-r from-primary via-foreground to-primary/70 bg-clip-text text-transparent font-logo"
                />
              </div>
            </div>

            {!isStandalone && (
              <Button
                onClick={handleInstallClick}
                variant="outline"
                size="sm"
                className="rounded-full border-primary/30 text-foreground hover:bg-primary hover:text-primary-foreground font-bold text-[10px] tracking-widest gap-1.5 h-8 px-3.5 uppercase transition-all"
              >
                <Download className="h-3 w-3" />
                Download App
              </Button>
            )}
          </div>

          <div className="flex flex-wrap justify-center items-center gap-x-5 gap-y-2 text-sm">
            {navLinks.map((link: any) => (
              <Link
                key={link.label}
                href={link.href}
                className="text-muted-foreground hover:text-primary transition-colors duration-200 font-medium"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/terms"
              className="text-muted-foreground hover:text-primary transition-colors duration-200 font-medium"
            >
              Terms
            </Link>
            <Link
              href="/privacy"
              className="text-muted-foreground hover:text-primary transition-colors duration-200 font-medium"
            >
              Privacy
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            {hasSocialLinks &&
              Object.entries(socialLinks).map(([platform, url]) => {
                if (!url) return null;
                const Icon = socialIconMap[platform];
                if (!Icon) return null;
                return (
                  <Link
                    key={platform}
                    href={url as string}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={platform}
                    className="w-9 h-9 rounded-full bg-primary/15 border border-primary/25 flex items-center justify-center text-primary hover:bg-primary hover:text-primary-foreground hover:scale-110 transition-all duration-200"
                  >
                    <Icon className="w-4 h-4" />
                  </Link>
                );
              })}
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-border/60 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <p>© {currentYear} {brandName}. All rights reserved.</p>

          <div className="flex flex-wrap items-center justify-center gap-4">
            {contactPhone && (
              <a href={`tel:${contactPhone}`} className="inline-flex items-center gap-1.5 hover:text-primary transition-colors">
                <Phone className="h-3.5 w-3.5 text-primary" />
                <span>{contactPhone}</span>
              </a>
            )}
            {contactEmail && (
              <a href={`mailto:${contactEmail}`} className="inline-flex items-center gap-1.5 hover:text-primary transition-colors">
                <Mail className="h-3.5 w-3.5 text-primary" />
                <span>{contactEmail}</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
