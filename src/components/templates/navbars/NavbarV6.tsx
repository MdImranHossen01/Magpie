/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import {
  Search,
  ShoppingCart,
  Heart,
  LogOut,
  LayoutDashboard,
  Settings,
  Truck,
  Package,
  User,
  X,
  FileText,
} from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import { useSession } from 'next-auth/react';
import { handleSignOut } from '@/lib/logout';
import { CartDrawer } from '@/components/layout/CartDrawer';
import { useSettings } from '@/components/SettingsProvider';
import { Logo } from '@/components/ui/logo';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuGroup,
} from '@/components/ui/dropdown-menu';
import { UserAvatar } from '@/components/ui/user-avatar';

export default function NavbarV6() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const settings = useSettings();
  const wishlistItems = useAppSelector((state) => state.wishlist.items);
  const cartCount = useAppSelector((state) =>
    state.cart.items.reduce((sum: number, item: any) => sum + (item.quantity || 1), 0)
  );

  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 50);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearchOpen(false);
    setMobileMenuOpen(false);
    router.push(`/shop?search=${encodeURIComponent(q)}`);
  };

  const navItems = [
    { href: '/', label: 'Home' },
    { href: '/shop', label: 'Shop' },
    { href: '/services', label: 'Services' },
    { href: '/portfolio', label: 'Portfolio' },
    { href: '/contact', label: 'Contact' },
  ];

  const userRole = (session?.user as any)?.role;
  const isAdmin = ['admin', 'super_admin', 'manager', 'moderator'].includes(userRole);
  const brandName = settings?.brandName || process.env.NEXT_PUBLIC_STORE_NAME || 'MAGPIE';

  return (
    <nav
      className={`sticky top-0 left-0 right-0 z-50 border-b border-primary/25 backdrop-blur-xl transition-all duration-300 font-body ${
        isScrolled
          ? 'bg-background/90 shadow-lg shadow-primary/10 py-1.5'
          : 'bg-background/75 py-2.5'
      }`}
    >
      <div className="container mx-auto px-4 md:px-6">
        <div className="flex items-center justify-between gap-3">
          {/* Glowing Futuristic Logo */}
          <div className="flex items-center shrink-0">
            <div className="relative group">
              <div className="absolute -inset-1 bg-primary/25 rounded-xl blur-sm opacity-60 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
              <div className="relative flex items-center">
                <Logo
                  imageClassName="size-8 md:size-9"
                  textClassName="text-base md:text-xl font-bold bg-gradient-to-r from-primary via-foreground to-primary/70 bg-clip-text text-transparent font-logo tracking-tight"
                />
              </div>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <div className="hidden lg:flex items-center space-x-1">
            {navItems.map((item) => {
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative px-3.5 py-2 rounded-md text-sm font-medium transition-colors duration-200 overflow-hidden after:content-[''] after:absolute after:bottom-0 after:left-1/2 after:-translate-x-1/2 after:h-[2px] after:bg-gradient-to-r after:from-primary after:to-accent after:transition-all after:duration-300 ${
                    isActive
                      ? 'text-primary after:w-4/5'
                      : 'text-muted-foreground hover:text-primary after:w-0 hover:after:w-4/5'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>

          {/* Right Actions + Glowing Quote CTA */}
          <div className="flex items-center gap-1.5 md:gap-2.5">
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              className="h-9 w-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
              aria-label="Toggle Search"
            >
              {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
            </button>

            <Link
              href="/wishlist"
              className="relative h-9 w-9 rounded-lg hidden sm:flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
              aria-label="Wishlist"
            >
              <Heart className="h-4 w-4" />
              {wishlistItems.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                  {wishlistItems.length}
                </span>
              )}
            </Link>

            <CartDrawer>
              <button
                type="button"
                className="relative h-9 w-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                aria-label="Shopping Cart"
              >
                <ShoppingCart className="h-4 w-4" />
                {cartCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </button>
            </CartDrawer>

            {status === 'authenticated' && session?.user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="h-9 w-9 rounded-full ring-1 ring-primary/30 hover:ring-primary transition-all flex items-center justify-center overflow-hidden"
                    aria-label="Account Menu"
                  >
                    <UserAvatar
                      name={session.user.name || 'User'}
                      src={session.user.image}
                      className="h-8 w-8"
                    />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 bg-card/95 backdrop-blur-xl border-primary/20">
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-semibold leading-none">{session.user.name}</p>
                      <p className="text-xs leading-none text-muted-foreground truncate">
                        {session.user.email}
                      </p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    {isAdmin && (
                      <DropdownMenuItem asChild>
                        <Link href="/admin/dashboard" className="cursor-pointer">
                          <LayoutDashboard className="mr-2 h-4 w-4" />
                          <span>Admin Dashboard</span>
                        </Link>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem asChild>
                      <Link href="/orders" className="cursor-pointer">
                        <Package className="mr-2 h-4 w-4" />
                        <span>My Orders</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/track-order" className="cursor-pointer">
                        <Truck className="mr-2 h-4 w-4" />
                        <span>Track Order</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/profile" className="cursor-pointer">
                        <Settings className="mr-2 h-4 w-4" />
                        <span>Profile Settings</span>
                      </Link>
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => handleSignOut('/login')}
                    className="text-destructive focus:text-destructive cursor-pointer"
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Sign Out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link
                href="/login"
                className="hidden sm:inline-flex items-center justify-center h-9 w-9 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                aria-label="Sign In"
              >
                <User className="h-4 w-4" />
              </Link>
            )}

            {/* Glowing Request Quote CTA */}
            <div className="relative hidden md:block ml-1 group">
              <div className="absolute -inset-0.5 bg-gradient-to-r from-primary/60 to-accent/60 rounded-lg blur opacity-70 group-hover:opacity-100 transition-all duration-500" />
              <Link
                href="/request-quotation"
                className="relative z-10 px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-xs font-bold tracking-wide flex items-center gap-1.5 transition-all duration-300"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Get Quote</span>
              </Link>
            </div>

            {/* 3-Line Morphing Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="relative w-10 h-10 flex lg:hidden items-center justify-center rounded-lg hover:bg-primary/10 focus:outline-none"
              aria-label="Toggle menu"
              aria-expanded={mobileMenuOpen}
            >
              <div className="relative w-5 h-4">
                <span
                  className={`block absolute left-0 h-0.5 w-5 bg-primary rounded-full transition-all duration-300 ${
                    mobileMenuOpen ? 'top-1.5 rotate-45' : 'top-0'
                  }`}
                />
                <span
                  className={`block absolute left-0 top-1.5 h-0.5 w-5 bg-primary rounded-full transition-all duration-200 ${
                    mobileMenuOpen ? 'opacity-0' : 'opacity-100'
                  }`}
                />
                <span
                  className={`block absolute left-0 h-0.5 w-5 bg-primary rounded-full transition-all duration-300 ${
                    mobileMenuOpen ? 'top-1.5 -rotate-45' : 'top-3'
                  }`}
                />
              </div>
            </button>
          </div>
        </div>

        {/* Inline Expandable Search Bar */}
        <div
          className={`overflow-hidden transition-all duration-300 ${
            searchOpen ? 'max-h-20 opacity-100 mt-3 pb-1' : 'max-h-0 opacity-0'
          }`}
        >
          <form onSubmit={handleSearch} className="relative flex items-center gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search products at ${brandName}...`}
              className="w-full h-10 rounded-lg bg-card/80 border border-primary/30 focus:border-primary px-4 pr-12 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors"
            />
            <button
              type="submit"
              className="absolute right-1.5 h-7 px-3 rounded-md bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition-colors"
            >
              Go
            </button>
          </form>
        </div>

        {/* Smooth Collapsible Mobile Drawer */}
        <div
          className={`lg:hidden overflow-hidden transition-all duration-300 ease-in-out ${
            mobileMenuOpen ? 'max-h-[420px] opacity-100 pt-3 pb-4' : 'max-h-0 opacity-0'
          }`}
        >
          <div className="space-y-1 border-t border-primary/20 pt-3">
            {navItems.map((item) => {
              const isActive = item.href === '/' ? pathname === '/' : pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`block px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-primary/15 text-primary font-semibold'
                      : 'text-muted-foreground hover:text-primary hover:bg-primary/10'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="px-4 pt-2 flex gap-2">
              {status !== 'authenticated' && (
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 py-2.5 rounded-lg border border-primary/30 text-center text-sm font-semibold text-foreground hover:bg-primary/10 transition-colors"
                >
                  Sign In
                </Link>
              )}
              <Link
                href="/request-quotation"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 py-2.5 rounded-lg bg-primary text-primary-foreground text-center text-sm font-bold hover:bg-primary/90 transition-colors"
              >
                Get Quote
              </Link>
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
