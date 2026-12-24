/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, usePathname } from 'next/navigation';
import { toast } from 'sonner';
import {
  Search,
  ShoppingCart,
  Heart,
  LogOut,
  LayoutDashboard,
  Settings,
  Truck,
  Package,
  Store,
  User,
  X,
  Mic,
  MicOff,
} from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import { useSession } from 'next-auth/react';
import { handleSignOut } from '@/lib/logout';
import { CartDrawer } from '@/components/layout/CartDrawer';
import { useSettings } from '@/components/SettingsProvider';
import { Logo } from '@/components/ui/logo';
import { ImpersonationDropdownCard } from '@/components/admin/ImpersonationDropdownCard';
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
  const [liveResults, setLiveResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 50);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setSearchOpen(false);
    setShowDropdown(false);
  }, [pathname]);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 50);
    } else {
      setShowDropdown(false);
    }
  }, [searchOpen]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setLiveResults([]);
      setShowDropdown(false);
      return;
    }
    const controller = new AbortController();
    debounceRef.current = setTimeout(async () => {
      setIsSearching(true);
      setShowDropdown(true);
      try {
        const res = await fetch(`/api/products?search=${encodeURIComponent(trimmed)}&limit=6`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data) ? data : data.products || [];
          setLiveResults(list);
          setShowDropdown(true);
        }
      } catch {
        // silent
      } finally {
        setIsSearching(false);
      }
    }, 350);
    return () => {
      controller.abort();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchQuery]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearchOpen(false);
    setMobileMenuOpen(false);
    setShowDropdown(false);
    setLiveResults([]);
    router.push(`/shop?search=${encodeURIComponent(q)}`);
  };

  const handleResultClick = () => {
    setShowDropdown(false);
    setSearchOpen(false);
    setSearchQuery('');
    setLiveResults([]);
  };

  const handleVoiceSearch = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.info('Voice search is not supported in this browser. Please use Chrome.');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognitionRef.current = recognition;
    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setSearchQuery(transcript);
        setSearchOpen(false);
        setShowDropdown(false);
        router.push(`/shop?search=${encodeURIComponent(transcript)}`);
      }
    };
    recognition.start();
  };

  const navItems = [
    { href: '/', label: 'Home' },
    { href: '/shop', label: 'Shop' },
    { href: '/portfolio', label: 'Portfolio' },
    { href: '/blog', label: 'Blogs' },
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
              className="hidden lg:flex h-9 w-9 rounded-lg items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
              aria-label="Toggle Search"
            >
              {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
            </button>

            <Link
              prefetch={false} href="/wishlist"
              className="relative h-9 w-9 rounded-lg hidden lg:flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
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
                className="relative hidden lg:flex h-9 w-9 rounded-lg items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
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
                    className="hidden lg:flex h-9 w-9 rounded-full ring-1 ring-primary/30 hover:ring-primary transition-all items-center justify-center overflow-hidden"
                    aria-label="Account Menu"
                  >
                    <UserAvatar
                      name={session.user.name || 'User'}
                      src={session.user.image}
                      className="h-8 w-8"
                    />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64 p-2 bg-card/95 backdrop-blur-xl border-primary/20">
                  <ImpersonationDropdownCard />
                  <DropdownMenuGroup>
                    <DropdownMenuLabel className="font-normal">
                      <div className="flex flex-col space-y-1">
                        <p className="text-sm font-semibold leading-none">{session.user.name}</p>
                        <p className="text-xs leading-none text-muted-foreground truncate">
                          {session.user.email}
                        </p>
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />

                    {/* Role Based Navigation (Matches NavbarV1) */}
                    {userRole === 'super_admin' ? (
                      <>
                        <DropdownMenuItem asChild>
                          <Link prefetch={false} href="/admin/dashboard" className="cursor-pointer">
                            <LayoutDashboard className="mr-2 h-4 w-4" /> Admin Dashboard
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link prefetch={false} href="/admin/system-design" className="cursor-pointer">
                            <Settings className="mr-2 h-4 w-4" /> Infrastructure &amp; Marketing
                          </Link>
                        </DropdownMenuItem>
                      </>
                    ) : userRole === 'admin' ? (
                      <>
                        <DropdownMenuItem asChild>
                          <Link prefetch={false} href="/admin/dashboard" className="cursor-pointer">
                            <LayoutDashboard className="mr-2 h-4 w-4" /> Admin Dashboard
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link prefetch={false} href="/admin/orders" className="cursor-pointer">
                            <Truck className="mr-2 h-4 w-4" /> Manage Orders
                          </Link>
                        </DropdownMenuItem>
                      </>
                    ) : userRole === 'reseller' ? (
                      <>
                        <DropdownMenuItem asChild>
                          <Link prefetch={false} href="/reseller-dashboard" className="cursor-pointer">
                            <LayoutDashboard className="mr-2 h-4 w-4" /> Reseller Dashboard
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link prefetch={false} href="/reseller/products" className="cursor-pointer">
                            <Store className="mr-2 h-4 w-4" /> My Products
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link prefetch={false} href="/reseller/orders" className="cursor-pointer">
                            <Truck className="mr-2 h-4 w-4" /> Store Orders
                          </Link>
                        </DropdownMenuItem>
                      </>
                    ) : (
                      <>
                        <DropdownMenuItem asChild>
                          <Link prefetch={false} href="/dashboard" className="cursor-pointer">
                            <LayoutDashboard className="mr-2 h-4 w-4" /> Dashboard
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link prefetch={false} href="/track-order" className="cursor-pointer">
                            <Truck className="mr-2 h-4 w-4" /> Track Order
                          </Link>
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => handleSignOut()}
                    className="text-destructive focus:text-destructive cursor-pointer"
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Sign Out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link
                prefetch={false} href="/login"
                className="hidden lg:inline-flex items-center justify-center h-9 w-9 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                aria-label="Sign In"
              >
                <User className="h-4 w-4" />
              </Link>
            )}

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

        {/* Inline Expandable Search Bar with Voice Search & Live Auto-Suggestions */}
        {searchOpen && (
          <div ref={searchContainerRef} className="relative mt-3 pb-1">
            <form onSubmit={handleSearch} className="relative flex items-center gap-2">
              <Search className="absolute left-3.5 h-4 w-4 text-muted-foreground pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => {
                  if (searchQuery.trim() && (liveResults.length > 0 || isSearching)) {
                    setShowDropdown(true);
                  }
                }}
                autoComplete="off"
                placeholder={isListening ? 'Listening...' : `Search products at ${brandName}...`}
                className="w-full h-10 rounded-lg bg-card/80 border border-primary/30 focus:border-primary pl-10 pr-24 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors"
              />
              <button
                type="button"
                onClick={handleVoiceSearch}
                title={isListening ? 'Stop listening' : 'Search by voice'}
                aria-label={isListening ? 'Stop listening' : 'Search by voice'}
                className={`absolute right-14 h-7 w-7 rounded-md flex items-center justify-center transition-colors ${
                  isListening
                    ? 'text-destructive bg-destructive/10 animate-pulse'
                    : 'text-muted-foreground hover:text-primary hover:bg-primary/10'
                }`}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <button
                type="submit"
                className="absolute right-1.5 h-7 px-3 rounded-md bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition-colors"
              >
                Go
              </button>
            </form>

            {showDropdown && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-background border border-border rounded-2xl shadow-xl z-50 overflow-hidden">
                {isSearching ? (
                  <div className="flex items-center justify-center py-6 gap-2 text-muted-foreground text-xs">
                    <div className="h-3.5 w-3.5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                    Searching...
                  </div>
                ) : liveResults.length > 0 ? (
                  <>
                    <ul className="divide-y divide-border/50 max-h-80 overflow-y-auto">
                      {liveResults.map((product: any) => {
                        const price = product.salePrice ?? product.discountPrice ?? product.price;
                        const image = product.images?.[0];
                        return (
                          <li key={product._id}>
                            <Link
                              href={`/product/${product.slug}`}
                              onClick={handleResultClick}
                              className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/50 transition-colors group"
                            >
                              {image ? (
                                <div className="h-10 w-10 rounded-lg overflow-hidden shrink-0 bg-muted">
                                  <Image
                                    src={image}
                                    alt={product.name}
                                    width={40}
                                    height={40}
                                    unoptimized
                                    className="h-full w-full object-cover"
                                  />
                                </div>
                              ) : (
                                <div className="h-10 w-10 rounded-lg bg-muted shrink-0 flex items-center justify-center">
                                  <Search className="h-4 w-4 text-muted-foreground" />
                                </div>
                              )}
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                                  {product.name}
                                </p>
                                {price != null && (
                                  <p className="text-[11px] text-primary font-bold">
                                    ৳{Number(price).toLocaleString()}
                                  </p>
                                )}
                              </div>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                    <div className="border-t border-border/50 px-4 py-2.5 bg-muted/20">
                      <Link
                        href={`/shop?search=${encodeURIComponent(searchQuery.trim())}`}
                        onClick={handleResultClick}
                        className="flex items-center justify-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                      >
                        <Search className="h-3 w-3" />
                        See all results for &ldquo;{searchQuery.trim()}&rdquo;
                      </Link>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center py-6 text-muted-foreground text-xs gap-1">
                    <Search className="h-5 w-5 mb-1 opacity-40" />
                    No results found for &ldquo;{searchQuery.trim()}&rdquo;
                  </div>
                )}
              </div>
            )}
          </div>
        )}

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
            {status !== 'authenticated' && (
              <div className="px-4 pt-2 flex gap-2">
                <Link
                  prefetch={false} href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 py-2.5 rounded-lg border border-primary/30 text-center text-sm font-semibold text-foreground hover:bg-primary/10 transition-colors"
                >
                  Sign In
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
