'use client';

import React, { createContext, useContext } from 'react';

interface SettingsContextType {
  isReseller?: boolean;
  brandName?: string;
  googleAuthEnabled?: boolean;
  siteDescription?: string;
  logoUrl?: string;
  marqueeText?: string;
  categories?: any[];
  brands?: any[];
  socialLinks?: {
    facebook?: string;
    twitter?: string;
    instagram?: string;
    youtube?: string;
    linkedin?: string;
    tiktok?: string;
    whatsapp?: string;
  };
  uiTemplates?: {
    theme?: string;
    logoFont?: string;
    bodyFont?: string;
    splashScreen?: string;
    authPage?: string;
  };
  vercelUsageConfig?: {
    showToAdmin?: boolean;
    monthlyLimitUsd?: number;
  };
  aiConfig?: {
    geminiApiKey?: string;
    openRouterApiKey?: string;
  };
  footerNavigation?: {
    label: string;
    href: string;
  }[];
  testimonials?: {
    name: string;
    role: string;
    content: string;
    image: string;
    rating: number;
  }[];
  scrollShowcase?: {
    enabled?: boolean;
    headerLine1?: string;
    headerLine2?: string;
    stickyPrefix?: string;
    items?: string[];
    outroText?: string;
    ctaText?: string;
    ctaLink?: string;
  };
  horizontalShowcase?: {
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
  };
  contact?: {
    email?: string;
    phone?: string;
    address?: string;
  };
  messagingConfig?: {
    enabled?: boolean;
    websiteLiveChat?: boolean;
    messenger?: boolean;
    instagram?: boolean;
    whatsapp?: boolean;
    aiAutoReply?: boolean;
    fbCommentAutoReply?: boolean;
    welcomeMessage?: string;
    pusherKey?: string;
    pusherCluster?: string;
  };
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ 
  children, 
  settings 
}: { 
  children: React.ReactNode; 
  settings: SettingsContextType;
}) {
  const parentSettings = useContext(SettingsContext);

  const sanitizedSettings = React.useMemo(() => {
    if (!settings) return parentSettings || settings;
    const socialLinks = settings.socialLinks ? { ...settings.socialLinks } : undefined;
    
    if (socialLinks) {
      Object.keys(socialLinks).forEach((platform) => {
        const key = platform as keyof typeof socialLinks;
        let url = socialLinks[key]?.trim();
        if (url) {
          // If the platform is whatsapp, handle formats like 'wa.me/...' or a raw phone number
          if (key === 'whatsapp') {
            let phone = '';
            if (url.includes('wa.me/')) {
              const parts = url.split('wa.me/');
              phone = parts[parts.length - 1];
            } else if (url.includes('whatsapp.com/')) {
              const parts = url.split('phone=');
              if (parts.length > 1) {
                phone = parts[1];
              } else {
                phone = url.replace(/[^0-9]/g, '');
              }
            } else {
              phone = url.replace(/[^0-9]/g, '');
            }
            
            // Strip query params or non-digit chars
            phone = phone.split('?')[0].replace(/[^0-9]/g, '');
            socialLinks.whatsapp = `https://wa.me/${phone}`;
          } else {
            // For other social links, ensure they are absolute URLs
            if (!url.startsWith('http://') && !url.startsWith('https://')) {
              socialLinks[key] = `https://${url}`;
            }
          }
        }
      });
    }
    
    return {
      ...(parentSettings || {}),
      ...settings,
      categories: settings.categories !== undefined ? settings.categories : parentSettings?.categories,
      brands: settings.brands !== undefined ? settings.brands : parentSettings?.brands,
      socialLinks: socialLinks ?? parentSettings?.socialLinks,
    };
  }, [settings, parentSettings]);

  return (
    <SettingsContext.Provider value={sanitizedSettings}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  const base = context || {};
  return {
    ...base,
    brandName: base.brandName || process.env.NEXT_PUBLIC_STORE_NAME || 'Store',
    contact: {
      ...base.contact,
      email: base.contact?.email || process.env.NEXT_PUBLIC_SUPPORT_EMAIL || (process.env.NEXT_PUBLIC_ROOT_DOMAIN ? `support@${process.env.NEXT_PUBLIC_ROOT_DOMAIN}` : ''),
      phone: base.contact?.phone || process.env.NEXT_PUBLIC_SUPPORT_PHONE || '',
    }
  } as SettingsContextType;
}

