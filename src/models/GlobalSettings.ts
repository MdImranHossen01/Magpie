import mongoose, { Document, Model, Schema } from 'mongoose';

export interface IGlobalSettings extends Document {
  brandName: string;
  contact?: {
    email?: string;
    phone?: string;
    address?: string;
  };
  logoUrl?: string;
  socialLinks?: {
    facebook?: string;
    twitter?: string;
    instagram?: string;
    youtube?: string;
    linkedin?: string;
    tiktok?: string;
    whatsapp?: string;
  };
  marqueeText?: string;
  platformCommissionRate?: number;
  freeDeliveryThreshold?: number;
  deliveryChargeInsideDhaka?: number;
  deliveryChargeOutsideDhaka?: number;
  metaTitle?: string;
  metaDescription?: string;
  googleTagManagerId?: string;
  searchConsoleMeta?: string;
  facebookDomainVerification?: string;
  metaPixelId?: string;
  facebookAccessToken?: string;
  facebookTestEventCode?: string;
  tiktokPixelId?: string;
  tiktokAccessToken?: string;
  tiktokDomainVerification?: string;
  tiktokTestEventCode?: string;
  courierConfig?: {
    activeProvider?: 'steadfast' | 'pathao' | 'redx' | 'none';
    steadfast?: {
      apiKey?: string;
      secretKey?: string;
    };
    pathao?: {
      clientId?: string;
      clientSecret?: string;
      storeId?: string;
      username?: string;
      password?: string;
      isSandbox?: boolean;
    };
    redx?: {
      apiKey?: string;
      isSandbox?: boolean;
    };
    bdCourier?: {
      apiKey?: string;
    };
  };
  subscriptionConfig?: {
    activationThreshold?: number;
    rewardPercentage?: number;
  };
  paymentConfig?: {
    activeMethod?: 'sslcommerz' | 'stripe' | 'none';
    activeMethods?: string[];
    cashOnDelivery?: boolean;
    sslcommerz?: {
      storeId?: string;
      storePassword?: string;
      isSandbox?: boolean;
      active?: boolean;
    };
    stripe?: {
      secretKey?: string;
      publishableKey?: string;
      webhookSecret?: string;
      active?: boolean;
    };
  };
  manualPaymentConfig?: {
    bkash?: { number: string; qrCode?: string; active: boolean };
    nagad?: { number: string; qrCode?: string; active: boolean };
    rocket?: { number: string; qrCode?: string; active: boolean };
    banglaQr?: { qrCode?: string; active: boolean };
    instructions?: string;
  };
  googleAnalyticsId?: string; // GA4 Measurement ID (G-XXXXXX)
  googleAnalyticsPropertyId?: string; // GA4 Property ID (Numeric)
  googleSearchConsoleId?: string; // Search Console Site URL (e.g. https://www.example.com/ or sc-domain:example.com)
  superAdminNote?: string;
  aiConfig?: {
    geminiApiKey?: string;
    openRouterApiKey?: string;
  };
  googleAuthConfig?: {
    clientId?: string;
    clientSecret?: string;
  };
  uiTemplates?: {
    layout?: string;
    navbar?: string;
    hero?: string;
    categories?: string;
    productCard?: string;
    productDetail?: string;
    blogDetail?: string;
    shopListing?: string;
    blogListing?: string;
    footer?: string;
    splashScreen?: string;
    authPage?: string;
    theme?: string;
    logoFont?: string;
    bodyFont?: string;
  };
  saasSubscription?: {
    expiryDate: Date;
    status: 'Active' | 'Expired' | 'Suspended';
  };
  vercelUsageConfig?: {
    showToAdmin?: boolean;
    monthlyLimitUsd?: number;
    cachedSnapshot?: any;
    cachedAt?: Date;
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
    aiSystemPrompt?: string;
    fbCommentKeywords?: string;
    fbCommentPublicReply?: string;
    fbCommentPrivateReply?: string;
    pusherAppId?: string;
    pusherKey?: string;
    pusherSecret?: string;
    pusherCluster?: string;
    metaPageId?: string;
    metaPageAccessToken?: string;
    metaWebhookVerifyToken?: string;
    whatsappPhoneNumberId?: string;
    whatsappAccessToken?: string;
    quickReplies?: { shortcut: string; text: string }[];
  };
  partnerPolicy?: {
    effectiveDateMode?: 'joining_date' | 'next_accounting_period';
    accountingPeriodType?: 'monthly' | 'quarterly' | 'yearly';
    enforceLiabilityCheckOnCapitalReturn?: boolean;
  };
  securityConfig?: {
    turnstileSiteKey?: string;
    turnstileSecretKey?: string;
    enableCaptchaOnQuotation?: boolean;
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
  createdAt: Date;
  updatedAt: Date;
}

import { encrypt, decrypt } from '@/lib/encryption';

const GlobalSettingsSchema: Schema<IGlobalSettings> = new Schema(
  {
    brandName: { type: String },
    contact: { type: Object, default: {} },
    logoUrl: { type: String, default: '/logo.webp' },
    socialLinks: { type: Object, default: {} },
    marqueeText: { type: String },
    platformCommissionRate: { type: Number, default: 10, min: 0, max: 100 },
    freeDeliveryThreshold: { type: Number, default: 0 },
    deliveryChargeInsideDhaka: { type: Number, default: 60 },
    deliveryChargeOutsideDhaka: { type: Number, default: 120 },
    metaTitle: { type: String, default: '' },
    metaDescription: { type: String, default: '' },
    googleTagManagerId: { type: String },
    searchConsoleMeta: { type: String },
    facebookDomainVerification: { type: String },
    metaPixelId: { type: String },
    facebookAccessToken: { type: String },
    facebookTestEventCode: { type: String },
    tiktokPixelId: { type: String },
    tiktokAccessToken: { type: String },
    tiktokDomainVerification: { type: String },
    tiktokTestEventCode: { type: String },
    courierConfig: { type: Object, default: { activeProvider: 'none' } },
    subscriptionConfig: { type: Object, default: { activationThreshold: 5000, rewardPercentage: 5 } },
    paymentConfig: { type: Object, default: { activeMethod: 'none' } },
    manualPaymentConfig: { type: Object, default: {} },
    googleAnalyticsId: { type: String },
    googleAnalyticsPropertyId: { type: String },
    googleSearchConsoleId: { type: String },
    superAdminNote: { type: String },
    aiConfig: {
      geminiApiKey: { type: String },
      openRouterApiKey: { type: String }
    },
    uiTemplates: { type: Object, default: {} },
    saasSubscription: {
      expiryDate: { type: Date, index: true },
      status: { type: String, enum: ['Active', 'Expired', 'Suspended'], default: 'Active' },
    },
    vercelUsageConfig: {
      showToAdmin: { type: Boolean, default: false },
      monthlyLimitUsd: { type: Number, default: 4 },
      cachedSnapshot: { type: Schema.Types.Mixed },
      cachedAt: { type: Date },
    },
    messagingConfig: {
      type: Object,
      default: {
        enabled: false,
        websiteLiveChat: false,
        messenger: false,
        instagram: false,
        whatsapp: false,
        aiAutoReply: false,
        fbCommentAutoReply: false,
        welcomeMessage: 'আসসালামু আলাইকুম! কীভাবে সাহায্য করতে পারি?',
        fbCommentKeywords: 'price,dam,দাম,কত,order,অর্ডার,inbox',
        fbCommentPublicReply: 'ধন্যবাদ! আপনার ইনবক্সে বিস্তারিত ও দাম পাঠানো হয়েছে।',
        fbCommentPrivateReply: 'আসসালামু আলাইকুম! আমাদের পোস্টে কমেন্ট করার জন্য ধন্যবাদ। কোন প্রোডাক্টটি সম্পর্কে জানতে চান?',
        pusherCluster: 'ap2',
      },
    },
    partnerPolicy: {
      type: Object,
      default: {
        effectiveDateMode: 'joining_date',
        accountingPeriodType: 'monthly',
        enforceLiabilityCheckOnCapitalReturn: true,
      },
    },
    securityConfig: {
      type: Object,
      default: {
        turnstileSiteKey: '',
        turnstileSecretKey: '',
        enableCaptchaOnQuotation: false,
      },
    },
    googleAuthConfig: {
      clientId: { type: String, default: '' },
      clientSecret: { type: String, default: '' },
    },
    footerNavigation: [
      {
        label: { type: String },
        href: { type: String },
      }
    ],
    testimonials: [
      {
        name: { type: String },
        role: { type: String },
        content: { type: String },
        image: { type: String },
        rating: { type: Number, default: 5 },
      }
    ],
    scrollShowcase: {
      enabled: { type: Boolean, default: true },
      headerLine1: { type: String, default: 'we can' },
      headerLine2: { type: String, default: 'brand it.' },
      stickyPrefix: { type: String, default: 'we can' },
      items: { type: [String], default: undefined },
      outroText: { type: String, default: 'ready?' },
      ctaText: { type: String, default: 'Request a Quotation' },
      ctaLink: { type: String, default: '/request-quotation' },
    },
    horizontalShowcase: {
      enabled: { type: Boolean, default: true },
      introLine1: { type: String, default: 'Crafted' },
      introLine2: { type: String, default: 'Corporate' },
      introLine3: { type: String, default: 'Gifting' },
      introCaption: {
        type: String,
        default: 'Bespoke executive gift sets, custom logo engraving & pan-Bangladesh bulk delivery.',
      },
      pinStatement: {
        type: String,
        default:
          'From executive leather diaries and laser-engraved metal pens to luxury festive hampers — every detail is tailored to carry your brand.',
      },
      galleryImages: { type: [String], default: undefined },
      outroImage: { type: String, default: '' },
      outroTitle: { type: String, default: 'Curated by MAGPIE' },
      outroLink: { type: String, default: '/request-quotation' },
    },
  },
  {
    timestamps: true,
    toJSON: {
      getters: false, // Prevent automatic decryption and exposure in API responses
      transform: (doc, ret) => {
        // Security: Explicitly remove sensitive courier credentials from serialized output
        if (ret.courierConfig) {
          delete ret.courierConfig.steadfast;
          delete ret.courierConfig.pathao;
          delete ret.courierConfig.redx;
        }
        // Security: Remove sensitive Payment credentials
        if (ret.paymentConfig) {
          delete ret.paymentConfig.sslcommerz;
          if (ret.paymentConfig.stripe) {
            delete ret.paymentConfig.stripe.secretKey;
            delete ret.paymentConfig.stripe.webhookSecret;
          }
        }
        if (ret.messagingConfig) {
          delete ret.messagingConfig.pusherSecret;
          delete ret.messagingConfig.metaPageAccessToken;
          delete ret.messagingConfig.metaWebhookVerifyToken;
          delete ret.messagingConfig.whatsappAccessToken;
        }
        if (ret.securityConfig) {
          delete ret.securityConfig.turnstileSecretKey;
        }
        return ret;
      }
    },
    toObject: { getters: true } // Keep getters enabled for internal server-side logic
  }
);

const GlobalSettings: Model<IGlobalSettings> =
  mongoose.models.GlobalSettings || mongoose.model<IGlobalSettings>('GlobalSettings', GlobalSettingsSchema);

export default GlobalSettings;
