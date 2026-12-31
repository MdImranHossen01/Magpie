import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { Marquee } from '@/components/layout/Marquee';
import { getCachedSettings, getCachedCategories, getCachedBrands } from '@/lib/data-fetching';
import { ScrollToTop } from '@/components/layout/ScrollToTop';
import { MobileBottomNavbar } from '@/components/layout/MobileBottomNavbar';
import { StorefrontLiveChatWidget } from '@/components/chat/StorefrontLiveChatWidget';
import SubscriptionBlocker from '../components/SubscriptionBlocker';

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  let settings = null;
  let initialCategories: any[] = [];
  let initialBrands: any[] = [];
  try {
    const [fetchedSettings, fetchedCats, fetchedBrands] = await Promise.all([
      getCachedSettings(),
      getCachedCategories(),
      getCachedBrands(),
    ]);
    settings = fetchedSettings;
    initialCategories = fetchedCats || [];
    initialBrands = fetchedBrands || [];
  } catch (error) {
    console.error('Failed to fetch settings/categories/brands:', error);
  }

  const sub = settings?.saasSubscription;
  const isExpired = sub
    ? sub.status !== 'Active' || (sub.expiryDate && new Date(sub.expiryDate).getTime() < Date.now())
    : false;
  const storeName = settings?.brandName || process.env.NEXT_PUBLIC_STORE_NAME || 'Store';
  const marqueeText = settings?.marqueeText !== undefined
    ? settings.marqueeText
    : `Welcome to ${storeName}! Free shipping available.`;
  const ui = {
    layout: settings?.uiTemplates?.layout || 'v1',
    navbar: settings?.uiTemplates?.navbar || 'v1',
    footer: settings?.uiTemplates?.footer || 'v1',
  };

  return (
    <>
      {isExpired && <SubscriptionBlocker brandName={storeName} />}
      <Marquee marqueeText={marqueeText} />
      <Navbar style={ui.navbar} initialCategories={initialCategories} initialBrands={initialBrands} />
      <main className="flex-1">{children}</main>
      <div className="pb-16 md:pb-0">
        <Footer style={ui.footer} />
      </div>
      <ScrollToTop />
      {settings?.messagingConfig?.enabled && settings?.messagingConfig?.websiteLiveChat && (
        <StorefrontLiveChatWidget
          brandName={storeName}
          welcomeMessage={settings?.messagingConfig?.welcomeMessage}
          pusherKey={settings?.messagingConfig?.pusherKey}
          pusherCluster={settings?.messagingConfig?.pusherCluster}
          supportOnline={settings?.messagingConfig?.supportOnline}
          side="left"
        />
      )}
      <MobileBottomNavbar />
    </>
  );
}
