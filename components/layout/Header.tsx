"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  ShoppingCart,
  Heart,
  User as UserIcon,
  ShieldCheck,
  LogOut,
  Package,
  ChevronDown,
  Sparkles,
  ShoppingBag,
  Menu,
  X,
  Truck,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useCart } from "@/hooks/useCart";
import { useToast } from "@/components/providers/ToastProvider";
import {
  DEFAULT_STORE_SETTINGS,
  SITE_NAME,
  formatBDT,
  getEffectivePrice,
  isAdminRole,
} from "@/lib/constants";
import { FALLBACK_PRODUCTS, getSafeImageUrl } from "@/lib/fallback-data";
import type { Product, Profile } from "@/types/database";

export function Header() {
  const router = useRouter();
  const { itemCount } = useCart();
  const { success } = useToast();

  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Product[]>([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const [searching, setSearching] = useState(false);

  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const mobileSearchContainerRef = useRef<HTMLDivElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  // Load authenticated user + profile
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();

    const loadAuth = async () => {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();
      setUser(authUser ?? null);

      if (authUser) {
        const { data: profileData } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", authUser.id)
          .maybeSingle();
        if (profileData) {
          setProfile(profileData as Profile);
        }
      } else {
        setProfile(null);
      }
    };

    void loadAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
      } else {
        void supabase
          .from("profiles")
          .select("*")
          .eq("id", nextUser.id)
          .maybeSingle()
          .then(({ data }) => {
            if (data) setProfile(data as Profile);
          });
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const insideDesktopSearch =
        searchContainerRef.current && searchContainerRef.current.contains(target);
      const insideMobileSearch =
        mobileSearchContainerRef.current &&
        mobileSearchContainerRef.current.contains(target);

      if (!insideDesktopSearch && !insideMobileSearch) {
        setSearchFocused(false);
      }
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(target)
      ) {
        setAccountOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounced live search suggestions
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);

    const timer = setTimeout(async () => {
      const lower = trimmed.toLowerCase();
      const localMatches = FALLBACK_PRODUCTS.filter(
        (p) =>
          p.name.toLowerCase().includes(lower) ||
          (p.brand ?? "").toLowerCase().includes(lower) ||
          (p.category?.name ?? "").toLowerCase().includes(lower)
      ).slice(0, 6);

      if (!isSupabaseConfigured()) {
        if (!cancelled) {
          setSuggestions(localMatches);
          setSearching(false);
        }
        return;
      }

      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from("products")
          .select("*, category:categories(*)")
          .eq("is_active", true)
          .or(`name.ilike.%${trimmed}%,brand.ilike.%${trimmed}%`)
          .limit(6);

        if (!cancelled) {
          if (!error && data && data.length > 0) {
            setSuggestions(data as Product[]);
          } else {
            setSuggestions(localMatches);
          }
          setSearching(false);
        }
      } catch {
        if (!cancelled) {
          setSuggestions(localMatches);
          setSearching(false);
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    setSearchFocused(false);
    if (trimmed) {
      router.push(`/products?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/products");
    }
  };

  const handleSignOut = async () => {
    if (isSupabaseConfigured()) {
      const supabase = createClient();
      await supabase.auth.signOut();
    }
    setUser(null);
    setProfile(null);
    setAccountOpen(false);
    success("Signed out", "You have been logged out of Mandi Store.");
    router.refresh();
  };

  const showAdminLink = isAdminRole(profile?.role, user?.email);
  const displayName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split("@")[0] ||
    "Account";

  const renderSearchDropdown = () => {
    if (!searchFocused || query.trim().length < 2) return null;
    return (
      <div className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border border-card-border bg-white text-ink-primary shadow-xl">
        {searching ? (
          <div className="px-4 py-4 text-center text-xs text-ink-secondary">
            Searching Mandi Store...
          </div>
        ) : suggestions.length > 0 ? (
          <div>
            <ul className="divide-y divide-slate-100">
              {suggestions.map((product) => {
                const effectivePrice = getEffectivePrice(
                  product.price,
                  product.discount_price
                );
                return (
                  <li key={product.id}>
                    <Link
                      href={`/products/${product.slug}`}
                      onClick={() => setSearchFocused(false)}
                      className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-sky-soft/50"
                    >
                      <img
                        src={getSafeImageUrl(product.images)}
                        alt={product.name}
                        className="h-11 w-11 shrink-0 rounded-lg border border-slate-100 object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink-primary">
                          {product.name}
                        </p>
                        <div className="mt-0.5 flex items-center gap-2">
                          <span className="text-xs font-bold text-sky-dark">
                            {formatBDT(effectivePrice)}
                          </span>
                          {product.discount_price &&
                            product.discount_price < product.price && (
                              <span className="text-[11px] text-slate-400 line-through">
                                {formatBDT(product.price)}
                              </span>
                            )}
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              onClick={handleSearchSubmit}
              className="flex w-full items-center justify-center gap-1.5 border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-sky-dark hover:bg-sky-soft"
            >
              <Search className="h-3.5 w-3.5" />
              See all results for &ldquo;{query.trim()}&rdquo;
            </button>
          </div>
        ) : (
          <div className="px-4 py-5 text-center text-xs text-ink-secondary">
            No matching products found for &ldquo;{query.trim()}&rdquo;.
          </div>
        )}
      </div>
    );
  };

  return (
    <header className="no-print sticky top-0 z-50 w-full shadow-sm">
      {/* Top utility announcement bar */}
      <div className="hidden border-b border-sky-dark/30 bg-sky-dark text-white sm:block">
        <div className="mandi-container flex h-8 items-center justify-between text-xs font-medium">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-sky-soft">
              <Truck className="h-3.5 w-3.5" />
              Free Delivery on orders over{" "}
              {formatBDT(DEFAULT_STORE_SETTINGS.free_delivery_threshold)}
            </span>
            <span className="hidden text-white/70 md:inline">|</span>
            <span className="hidden text-white/90 md:inline">
              Cash on Delivery • bKash • Nagad • Rocket
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/products?flash=true"
              className="text-amber-200 transition-colors hover:text-white"
            >
              Flash Sale
            </Link>
            <Link
              href="/track-order"
              className="text-white/90 transition-colors hover:text-white"
            >
              Track Order
            </Link>
            {showAdminLink && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1 rounded bg-white/15 px-2 py-0.5 font-semibold text-white hover:bg-white/25"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin Panel
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Main Sky Blue Navigation Bar */}
      <div className="bg-sky-primary text-white">
        <div className="mandi-container flex h-14 items-center justify-between gap-2.5 sm:h-[70px] sm:gap-5">
          <div className="flex items-center gap-2.5">
            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25 md:hidden"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>

            {/* Brand Logo */}
            <Link
              href="/"
              className="group flex shrink-0 items-center gap-2 focus:outline-none"
            >
              <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-white text-sky-primary shadow-sm transition-transform group-hover:scale-105 sm:h-10 sm:w-10">
                <ShoppingBag className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={2.4} />
                <Sparkles
                  className="absolute -right-1 -top-1 h-3.5 w-3.5 text-flash-accent"
                  fill="currentColor"
                />
              </div>
              <div className="flex flex-col leading-none">
                <span className="text-lg font-extrabold tracking-tight text-white sm:text-xl">
                  {SITE_NAME}
                </span>
                <span className="hidden text-[10px] font-medium tracking-wide text-sky-soft sm:block">
                  BANGLADESH
                </span>
              </div>
            </Link>
          </div>

          {/* Desktop/Tablet Live Search Bar (sm and up) */}
          <div ref={searchContainerRef} className="relative hidden flex-1 sm:block">
            <form onSubmit={handleSearchSubmit} className="relative flex w-full">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                placeholder="Search in Mandi Store..."
                aria-label="Search in Mandi Store"
                className="h-10 w-full rounded-lg border-0 bg-white pl-4 pr-12 text-sm text-ink-primary placeholder:text-slate-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-soft sm:h-11"
              />
              <button
                type="submit"
                aria-label="Search"
                className="absolute right-1 top-1 flex h-8 w-10 items-center justify-center rounded-md bg-flash-accent text-white transition-colors hover:bg-orange-600 sm:h-9 sm:w-11"
              >
                <Search className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
            </form>
            {renderSearchDropdown()}
          </div>

          {/* Right Action Icons */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            {/* Quick Mobile/Tablet Admin Badge or Login button */}
            {showAdminLink ? (
              <Link
                href="/admin"
                className="inline-flex h-9 items-center gap-1 rounded-lg bg-white px-2.5 text-xs font-bold text-sky-dark shadow-sm transition-colors hover:bg-sky-soft md:hidden"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin
              </Link>
            ) : (
              !user && (
                <Link
                  href="/login"
                  className="inline-flex h-9 items-center rounded-lg bg-white/15 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/25 md:hidden"
                >
                  Login
                </Link>
              )
            )}

            {/* Wishlist */}
            <Link
              href="/account?tab=wishlist"
              className="hidden h-10 w-10 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/15 sm:inline-flex"
              aria-label="Wishlist"
              title="Wishlist"
            >
              <Heart className="h-5 w-5" />
            </Link>

            {/* Cart with live badge */}
            <Link
              href="/cart"
              className="relative inline-flex h-10 items-center gap-1.5 rounded-lg px-2 text-white transition-colors hover:bg-white/15 sm:px-2.5"
              aria-label={`Shopping cart with ${itemCount} items`}
            >
              <div className="relative">
                <ShoppingCart className="h-5 w-5 sm:h-6 sm:w-6" />
                {itemCount > 0 && (
                  <span className="absolute -right-2 -top-2 flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-sky-primary bg-flash-accent px-1 text-[10px] font-extrabold leading-none text-white">
                    {itemCount > 99 ? "99+" : itemCount}
                  </span>
                )}
              </div>
              <span className="hidden text-sm font-semibold lg:inline">
                Cart
              </span>
            </Link>

            {/* Account Dropdown / Auth Buttons (md and up) */}
            <div ref={accountMenuRef} className="relative hidden md:block">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => setAccountOpen((prev) => !prev)}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-white/15 px-3 text-sm font-semibold text-white transition-colors hover:bg-white/25"
                  >
                    <UserIcon className="h-4 w-4" />
                    <span className="max-w-[110px] truncate">{displayName}</span>
                    <ChevronDown className="h-4 w-4 opacity-80" />
                  </button>

                  {accountOpen && (
                    <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-xl border border-card-border bg-white py-1.5 text-ink-primary shadow-xl">
                      <div className="border-b border-slate-100 px-4 py-2.5">
                        <p className="truncate text-sm font-bold text-ink-primary">
                          {displayName}
                        </p>
                        <p className="truncate text-xs text-ink-secondary">
                          {user.email}
                        </p>
                      </div>

                      {showAdminLink && (
                        <Link
                          href="/admin"
                          onClick={() => setAccountOpen(false)}
                          className="mx-2 my-1.5 flex items-center gap-2.5 rounded-lg bg-sky-soft px-3 py-2 text-sm font-bold text-sky-dark transition-colors hover:bg-sky-primary hover:text-white"
                        >
                          <ShieldCheck className="h-4 w-4" />
                          Admin Panel
                        </Link>
                      )}

                      <Link
                        href="/account"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-ink-primary hover:bg-slate-50"
                      >
                        <UserIcon className="h-4 w-4 text-sky-primary" />
                        My Profile
                      </Link>
                      <Link
                        href="/account?tab=orders"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-ink-primary hover:bg-slate-50"
                      >
                        <Package className="h-4 w-4 text-sky-primary" />
                        My Orders
                      </Link>
                      <Link
                        href="/account?tab=wishlist"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-ink-primary hover:bg-slate-50"
                      >
                        <Heart className="h-4 w-4 text-sky-primary" />
                        Wishlist
                      </Link>

                      <div className="my-1 border-t border-slate-100" />
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex items-center gap-1.5">
                  <Link
                    href="/login"
                    className="rounded-lg px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/15"
                  >
                    Login
                  </Link>
                  <Link
                    href="/signup"
                    className="rounded-lg bg-white px-3.5 py-2 text-sm font-bold text-sky-dark shadow-sm transition-colors hover:bg-sky-soft"
                  >
                    Sign Up
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Dedicated Full-Width Mobile Search Row (< sm) */}
        <div
          ref={mobileSearchContainerRef}
          className="mandi-container relative pb-2.5 sm:hidden"
        >
          <form onSubmit={handleSearchSubmit} className="relative flex w-full">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              placeholder="Search in Mandi Store..."
              aria-label="Search in Mandi Store"
              className="h-10 w-full rounded-lg border-0 bg-white pl-3.5 pr-11 text-sm text-ink-primary placeholder:text-slate-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-soft"
            />
            <button
              type="submit"
              aria-label="Search"
              className="absolute right-1 top-1 flex h-8 w-9 items-center justify-center rounded-md bg-flash-accent text-white transition-colors hover:bg-orange-600"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>
          {renderSearchDropdown()}
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-white/15 bg-sky-dark px-4 py-3 text-white md:hidden">
            <nav className="flex flex-col gap-1.5 text-sm font-medium">
              <Link
                href="/products"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-white/10"
              >
                All Products
              </Link>
              <Link
                href="/products?flash=true"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 text-amber-200 hover:bg-white/10"
              >
                Flash Sale Deals
              </Link>
              <Link
                href="/track-order"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-white/10"
              >
                Track Order
              </Link>
              <Link
                href="/account?tab=wishlist"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-white/10"
              >
                Wishlist
              </Link>
              {showAdminLink && (
                <Link
                  href="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center gap-2 rounded-lg bg-white/15 px-3 py-2 font-bold text-white"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Admin Panel
                </Link>
              )}
              <div className="my-1 border-t border-white/15" />
              {user ? (
                <div className="flex items-center justify-between px-3 py-1.5">
                  <Link
                    href="/account"
                    onClick={() => setMobileMenuOpen(false)}
                    className="font-semibold"
                  >
                    {displayName}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void handleSignOut();
                    }}
                    className="rounded-md bg-white/15 px-2.5 py-1 text-xs font-semibold"
                  >
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg border border-white/30 py-2 text-center font-semibold"
                  >
                    Login
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg bg-white py-2 text-center font-bold text-sky-dark"
                  >
                    Sign Up
                  </Link>
                </div>
              )}
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}
