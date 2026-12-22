'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { AppSidebar } from '@/components/layout/AppSidebar';
import AdminTopbar from '@/components/layout/AdminTopbar';
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
    } else if (status === 'authenticated' && session?.user) {
      const role = (session.user as any)?.role;
      const isSuperEmail = session.user.email?.toLowerCase() === 'imranshuvo101@gmail.com';
      const allowedRoles = ['admin', 'super_admin', 'partner', 'accountant', 'staff', 'manager', 'moderator'];
      if (!isSuperEmail && !allowedRoles.includes(role)) {
        router.push('/dashboard');
      }
    }
  }, [status, session, router]);

  if (status === 'loading') {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-xs text-muted-foreground font-bold">Checking permissions...</p>
        </div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return null;
  }

  const role = (session?.user as any)?.role;
  const isSuperEmail = session?.user?.email?.toLowerCase() === 'imranshuvo101@gmail.com';
  const allowedRoles = ['admin', 'super_admin', 'partner', 'accountant', 'staff', 'manager', 'moderator'];
  if (!isSuperEmail && !allowedRoles.includes(role)) {
    return null;
  }

  return (
    <SidebarProvider defaultOpen={false}>
      <AppSidebar />
      <SidebarInset>
        <AdminTopbar />
        <style dangerouslySetInnerHTML={{ __html: `@media (max-width: 767px) { .admin-mobile-clean h1 + p { display: none !important; } }` }} />
        <main className="admin-mobile-clean flex-1 items-start gap-4 px-2 pt-4 pb-24 md:px-4 md:py-6 md:gap-8 md:pb-8 w-full min-w-0">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

