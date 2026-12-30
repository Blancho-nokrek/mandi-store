import React from "react";
import Link from "next/link";
import {
  ShoppingBag,
  Sparkles,
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  Truck,
  RotateCcw,
} from "lucide-react";
import { DEFAULT_STORE_SETTINGS, SITE_NAME } from "@/lib/constants";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="no-print mt-12 border-t border-card-border bg-white text-ink-primary">
      {/* Trust Strip */}
      <div className="border-b border-card-border bg-sky-soft/60">
        <div className="mandi-container grid grid-cols-1 gap-4 py-5 sm:grid-cols-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-primary text-white">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-ink-primary">
                Nationwide Delivery
              </p>
              <p className="text-xs text-ink-secondary">
                Fast shipping across all 64 districts of Bangladesh
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-primary text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-ink-primary">
                100% Authentic Products
              </p>
              <p className="text-xs text-ink-secondary">
                Verified sellers with official brand warranties
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-primary text-white">
              <RotateCcw className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-ink-primary">
                7-Day Easy Returns
              </p>
              <p className="text-xs text-ink-secondary">
                Hassle-free returns & instant bKash/Nagad refunds
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Grid */}
      <div className="mandi-container grid grid-cols-1 gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
        {/* Brand Column */}
        <div>
          <Link href="/" className="inline-flex items-center gap-2">
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-sky-primary text-white">
              <ShoppingBag className="h-5 w-5" strokeWidth={2.4} />
              <Sparkles
                className="absolute -right-1 -top-1 h-3.5 w-3.5 text-flash-accent"
                fill="currentColor"
              />
            </div>
            <span className="text-xl font-extrabold tracking-tight text-sky-dark">
              {SITE_NAME}
            </span>
          </Link>
          <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
            Bangladesh&apos;s trusted sky-fast online marketplace for electronics,
            fashion, groceries, and home essentials at honest BDT prices.
          </p>
          <div className="mt-4 space-y-2 text-xs text-ink-secondary">
            <p className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-sky-primary" />
              {DEFAULT_STORE_SETTINGS.support_phone}
            </p>
            <p className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-sky-primary" />
              {DEFAULT_STORE_SETTINGS.support_email}
            </p>
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-primary" />
              <span>{DEFAULT_STORE_SETTINGS.store_address}</span>
            </p>
          </div>
        </div>

        {/* Customer Care */}
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-sky-dark">
            Customer Care
          </h3>
          <ul className="mt-3.5 space-y-2 text-sm text-ink-secondary">
            <li>
              <Link href="/account" className="hover:text-sky-primary">
                My Account
              </Link>
            </li>
            <li>
              <Link
                href="/account?tab=orders"
                className="hover:text-sky-primary"
              >
                Track Your Order
              </Link>
            </li>
            <li>
              <Link
                href="/account?tab=wishlist"
                className="hover:text-sky-primary"
              >
                Saved Wishlist
              </Link>
            </li>
            <li>
              <Link href="/cart" className="hover:text-sky-primary">
                Shopping Cart
              </Link>
            </li>
            <li>
              <Link href="/products?flash=true" className="hover:text-sky-primary">
                Flash Sale Deals
              </Link>
            </li>
          </ul>
        </div>

        {/* Popular Categories */}
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-sky-dark">
            Shop Categories
          </h3>
          <ul className="mt-3.5 space-y-2 text-sm text-ink-secondary">
            <li>
              <Link
                href="/category/electronics-gadgets"
                className="hover:text-sky-primary"
              >
                Electronics &amp; Gadgets
              </Link>
            </li>
            <li>
              <Link
                href="/category/mobiles-tablets"
                className="hover:text-sky-primary"
              >
                Mobiles &amp; Tablets
              </Link>
            </li>
            <li>
              <Link
                href="/category/mens-fashion"
                className="hover:text-sky-primary"
              >
                Men&apos;s Fashion
              </Link>
            </li>
            <li>
              <Link
                href="/category/womens-fashion"
                className="hover:text-sky-primary"
              >
                Women&apos;s Fashion
              </Link>
            </li>
            <li>
              <Link
                href="/category/home-living"
                className="hover:text-sky-primary"
              >
                Home &amp; Living
              </Link>
            </li>
          </ul>
        </div>

        {/* Payment Methods */}
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-sky-dark">
            Bangladesh Payment Methods
          </h3>
          <p className="mt-3 text-xs leading-relaxed text-ink-secondary">
            Pay safely on delivery or via Bangladesh&apos;s most popular mobile
            banking wallets.
          </p>
          <div className="mt-3.5 flex flex-wrap gap-2">
            <span className="inline-flex items-center rounded-lg border border-sky-200 bg-sky-soft px-3 py-1.5 text-xs font-bold text-sky-dark">
              Cash on Delivery
            </span>
            <span className="inline-flex items-center rounded-lg border border-pink-200 bg-pink-50 px-3 py-1.5 text-xs font-bold text-pink-700">
              bKash
            </span>
            <span className="inline-flex items-center rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-bold text-orange-700">
              Nagad
            </span>
            <span className="inline-flex items-center rounded-lg border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-bold text-purple-700">
              Rocket
            </span>
          </div>
          <div className="mt-4 rounded-xl border border-card-border bg-page-bg p-3 text-xs text-ink-secondary">
            <p className="font-semibold text-ink-primary">Delivery Charges</p>
            <p className="mt-1">
              Inside Dhaka: ৳{DEFAULT_STORE_SETTINGS.delivery_fee_inside_dhaka} •
              Outside Dhaka: ৳{DEFAULT_STORE_SETTINGS.delivery_fee_outside_dhaka}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Copyright Bar */}
      <div className="border-t border-card-border bg-slate-50">
        <div className="mandi-container flex flex-col items-center justify-between gap-2 py-4 text-xs text-ink-secondary sm:flex-row">
          <p>
            &copy; {year} {SITE_NAME} Bangladesh. All rights reserved.
          </p>
          <p>Built with Sky-Fast Care for Shoppers Across Bangladesh</p>
        </div>
      </div>
    </footer>
  );
}
