/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import * as SocialIcons from '@/components/ui/social-icons';
import {
  Circle,
  MapPin,
  Phone,
  Mail,
  Download,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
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

const socialLabels: Record<string, string> = {
  facebook: 'Facebook',
  twitter: 'X (Twitter)',
  instagram: 'Instagram',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  tiktok: 'TikTok',
  whatsapp: 'WhatsApp',
};

export default function FooterV1() {
  const settings = useSettings();
  const socialLinks = settings?.socialLinks || {};
  const hasSocialLinks = Object.values(socialLinks).some(v => v);

  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  const brandName = settings?.brandName || process.env.NEXT_PUBLIC_STORE_NAME || 'MAGPIE';

  useEffect(() => {
    try {
      if (localStorage.getItem('newsletter_subscribed') === 'true') {
        setSubscribed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed }),
      });
      const data = await res.json();
      if (res.ok) {
        setSubscribed(true);
        setEmail('');
        toast.success(`Thank you for subscribing! Welcome to ${brandName}.`);
        try {
          localStorage.setItem('newsletter_subscribed', 'true');
        } catch {
          // ignore
        }
      } else {
        toast.error(data.message || 'Failed to subscribe. Please try again.');
      }
    } catch {
      toast.error('Something went wrong. Please try again later.');
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    // Check if running in standalone mode (already installed)
    const checkStandalone = () => {
      const isStandaloneMode =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as any).standalone ||
        document.referrer.includes('android-app://');
      setIsStandalone(isStandaloneMode);
    };

    checkStandalone();

    // Detect iOS device
    const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    setIsIOS(isIOSDevice);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      toast.success('App installed successfully!');
    };

    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (isIOS) {
      toast.info('To install this app on your iPhone/iPad: Tap the "Share" icon in Safari and select "Add to Home Screen".', {
        duration: 8000,
      });
      return;
    }

    if (!deferredPrompt) {
      toast.info('To install the app: Click your browser menu (e.g. three dots icon in Chrome) and select "Install App" or "Add to Home Screen".', {
        duration: 6000,
      });
      return;
    }

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      toast.success('Thank you for installing our app!');
    }
    setDeferredPrompt(null);
  };

  const isResellerStore = Boolean(
    settings?.isReseller ||
    (typeof window !== 'undefined' && (
      window.location.pathname.startsWith('/store/') ||
      (window.location.hostname !== 'localhost' &&
       window.location.hostname !== '127.0.0.1' &&
       (process.env.NEXT_PUBLIC_ROOT_DOMAIN ? (
          window.location.hostname !== process.env.NEXT_PUBLIC_ROOT_DOMAIN &&
          window.location.hostname !== `www.${process.env.NEXT_PUBLIC_ROOT_DOMAIN}`
        ) : true))
    ))
  );

  const rawFooterNav = settings?.footerNavigation && settings.footerNavigation.length > 0
    ? settings.footerNavigation
    : [
      { label: 'Shop All', href: '/shop' },
      { label: 'Portfolio', href: '/portfolio' },
      { label: 'Request Quotation', href: '/request-quotation' },
      { label: 'New Arrivals', href: '/shop?filter=new' },
      { label: 'Order Tracking', href: '/track-order' },
      { label: 'Contact Support', href: '/contact' }
    ];
  const footerNav = rawFooterNav
    .filter((link: any) => link.label !== 'Contact Support')
    .filter((link: any) => !(link.href === '/reseller-program' || link.label?.toLowerCase().includes('reseller')));

  return (
    <footer className="border-t border-border/20 bg-foreground text-background dark:bg-card dark:text-foreground pt-10 md:pt-14 mt-6 md:mt-12 font-body">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-5">
          <div className="flex flex-col items-center text-center md:items-start md:text-left gap-4 lg:col-span-2">
            <Logo textClassName="text-xl md:text-2xl whitespace-nowrap text-background dark:text-foreground" />
            <p className="text-sm text-background/70 dark:text-muted-foreground w-full md:w-4/5 leading-relaxed">
              {settings?.siteDescription || 'Your premier destination for premium fashion, quality lifestyle products, and authentic shopping delivered right to your doorstep.'}
            </p>

            {/* PWA Download App Button */}
            {!isStandalone && !isResellerStore && (
              <Button
                onClick={handleInstallClick}
                variant="outline"
                className="mt-2 rounded-full bg-transparent border-background/30 dark:border-border text-background dark:text-foreground hover:bg-primary hover:text-primary-foreground hover:border-primary font-black text-[10px] tracking-widest gap-2 h-9 px-4 uppercase transition-all duration-300"
              >
                <Download className="h-3.5 w-3.5 animate-bounce" />
                Download App
              </Button>
            )}
          </div>

          <div className="flex flex-col items-center text-center md:items-start md:text-left md:pt-3">
            <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-background dark:text-foreground">Quick Links</h2>
            <ul className="grid gap-2 text-sm text-background/70 dark:text-muted-foreground">
              {footerNav.map((link: any) => (
                <li key={link.label}>
                  <Link href={link.href} className="hover:text-background dark:hover:text-primary transition-colors">{link.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col items-center text-center md:items-start md:text-left md:pt-3">
            <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-background dark:text-foreground">Information</h2>
            <ul className="grid gap-2 text-sm text-background/70 dark:text-muted-foreground">
              {!isResellerStore && (
                <li>
                  <Link href="/faq" className="hover:text-background dark:hover:text-primary transition-colors">FAQs</Link>
                </li>
              )}
              <li>
                <Link href="/contact" className="hover:text-background dark:hover:text-primary transition-colors">Contact Us</Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-background dark:hover:text-primary transition-colors">Terms & Conditions</Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-background dark:hover:text-primary transition-colors">Privacy Policy</Link>
              </li>
            </ul>
          </div>

          <div className="flex flex-col items-center text-center md:items-start md:text-left md:pt-3">
            <h2 className="mb-4 text-sm font-bold uppercase tracking-widest text-background dark:text-foreground">Contact</h2>
            <ul className="grid gap-3 text-sm text-background/70 dark:text-muted-foreground">
              {settings?.contact?.address && (
                <li className="flex items-start justify-center md:justify-start gap-2.5">
                  <MapPin size={16} className="text-primary mt-0.5 shrink-0" />
                  <span>{settings.contact.address}</span>
                </li>
              )}
              <li className="flex items-center justify-center md:justify-start gap-2.5">
                <Phone size={16} className="text-primary shrink-0" />
                <span>{settings?.contact?.phone || '+880 1234-567890'}</span>
              </li>
              <li className="flex items-center justify-center md:justify-start gap-2.5">
                <Mail size={16} className="text-primary shrink-0" />
                <span className="break-all">{settings?.contact?.email || process.env.NEXT_PUBLIC_SUPPORT_EMAIL || (process.env.NEXT_PUBLIC_ROOT_DOMAIN ? `support@${process.env.NEXT_PUBLIC_ROOT_DOMAIN}` : '')}</span>
              </li>
            </ul>

            {/* Newsletter under Contact */}
            <div className="mt-5 w-full max-w-xs">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-background dark:text-foreground">Newsletter</h3>
              {subscribed ? (
                <div className="flex items-center gap-2 text-xs font-medium text-background dark:text-primary border-b border-background/30 dark:border-primary/40 pb-2 justify-center md:justify-start">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>Subscribed to {brandName}!</span>
                </div>
              ) : (
                <form onSubmit={handleSubscribe} className="w-full">
                  <div className="flex items-center border-b border-background/40 dark:border-foreground/40 focus-within:border-background dark:focus-within:border-primary transition-colors pb-1.5">
                    <label htmlFor="footer-newsletter-email" className="sr-only">
                      Your Email
                    </label>
                    <input
                      id="footer-newsletter-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Your Email"
                      disabled={submitting}
                      className="w-full bg-transparent text-sm text-background dark:text-foreground placeholder:text-background/50 dark:placeholder:text-muted-foreground/80 outline-none pr-3"
                    />
                    <button
                      type="submit"
                      disabled={submitting}
                      aria-label="Subscribe to newsletter"
                      className="text-background/80 dark:text-foreground/80 hover:text-background dark:hover:text-primary transition-colors shrink-0 disabled:opacity-50"
                    >
                      {submitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Mail className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Social Icons after Newsletter */}
            {hasSocialLinks && (
              <div className="flex items-center justify-center md:justify-start gap-4 mt-5">
                {Object.entries(socialLinks).map(([platform, url]) => {
                  if (!url) return null;
                  const Icon = socialIconMap[platform];
                  if (!Icon) return null;

                  let safeUrl = "#";
                  if (url && url !== '#') {
                    try {
                      const parsedUrl = new URL(url as string);
                      if (['http:', 'https:', 'mailto:'].includes(parsedUrl.protocol)) {
                        safeUrl = url as string;
                      }
                    } catch (e) {
                      if (typeof url === 'string' && url.startsWith('/')) {
                        safeUrl = url;
                      }
                    }
                  }

                  return (
                    <a
                      key={platform}
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-background/70 dark:text-muted-foreground hover:text-background dark:hover:text-primary transition-all hover:scale-110"
                      aria-label={socialLabels[platform] || platform}
                    >
                      <Icon size={20} strokeWidth={2} />
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between border-t border-background/15 dark:border-border py-6 sm:flex-row text-sm text-background/60 dark:text-muted-foreground gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <p>© {new Date().getFullYear()} {settings?.brandName || process.env.NEXT_PUBLIC_STORE_NAME || 'Store'}. All rights reserved.</p>
          </div>

        </div>
      </div>
    </footer>
  );
}
