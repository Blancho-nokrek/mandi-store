"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ExternalLink, ShieldCheck, Crown, Plus } from "lucide-react";

const PAGE_TITLES: Array<{ prefix: string; title: string; subtitle: string }> = [
  {
    prefix: "/admin/products",
    title: "Products & Inventory",
    subtitle: "Manage catalog, pricing in BDT, images, variants & flash sales",
  },
  {
    prefix: "/admin/orders",
    title: "Orders & Payment Verification",
    subtitle: "Verify bKash / Nagad / Rocket TrxID, update status & print invoices",
  },
  {
    prefix: "/admin/categories",
    title: "Categories",
    subtitle: "Organize Mandi Store product categories and display order",
  },
  {
    prefix: "/admin/banners",
    title: "Homepage Banners",
    subtitle: "Configure Sky Blue hero sliders and promotional campaigns",
  },
  {
    prefix: "/admin/coupons",
    title: "Promo Coupons",
    subtitle: "Create percentage and fixed BDT discount vouchers",
  },
  {
    prefix: "/admin/settings",
    title: "Store & Payment Settings",
    subtitle: "Update MFS numbers, delivery charges, and store contact details",
  },
  {
    prefix: "/admin/users",
    title: "Users & Role Control",
    subtitle: "Super Admin control over admin, vendor, and customer roles",
  },
  {
    prefix: "/admin",
    title: "Dashboard Overview",
    subtitle: "Live sales metrics, revenue trends, and inventory alerts",
  },
];

interface AdminHeaderProps {
  isSuperAdmin: boolean;
  userName: string;
  userEmail: string;
  userRole: string;
  onOpenMobileMenu: () => void;
}

export function AdminHeader({
  isSuperAdmin,
  userName,
  userEmail,
  userRole,
  onOpenMobileMenu,
}: AdminHeaderProps) {
  const pathname = usePathname();
  const matched =
    PAGE_TITLES.find((item) =>
      item.prefix === "/admin"
        ? pathname === "/admin"
        : pathname.startsWith(item.prefix)
    ) ?? PAGE_TITLES[PAGE_TITLES.length - 1];

  return (
    <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between border-b border-card-border bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="inline-flex rounded-lg border border-card-border p-2 text-ink-secondary hover:bg-sky-soft hover:text-sky-dark lg:hidden"
          aria-label="Open admin navigation"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <h1 className="truncate text-base font-bold text-ink-primary sm:text-lg">
            {matched.title}
          </h1>
          <p className="hidden truncate text-xs text-ink-secondary sm:block">
            {matched.subtitle}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <Link
          href="/admin/products?new=1"
          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-primary px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-sky-dark"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Product</span>
        </Link>

        <Link
          href="/"
          target="_blank"
          rel="noreferrer"
          className="hidden items-center gap-1.5 rounded-lg border border-card-border bg-slate-50 px-3 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:border-sky-primary hover:bg-sky-soft hover:text-sky-dark sm:inline-flex"
        >
          <span>Storefront</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>

        <div
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
            isSuperAdmin
              ? "bg-amber-100 text-amber-800"
              : "bg-sky-soft text-sky-dark"
          }`}
        >
          {isSuperAdmin ? (
            <Crown className="h-3.5 w-3.5" />
          ) : (
            <ShieldCheck className="h-3.5 w-3.5" />
          )}
          <span className="hidden sm:inline">
            {isSuperAdmin ? "Super Admin" : userRole === "admin" ? "Admin" : userRole}
          </span>
        </div>

        <div
          className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-sky-primary to-sky-dark text-xs font-bold text-white shadow-sm"
          title={`${userName || "Admin"} (${userEmail})`}
        >
          {(userName || userEmail || "A").slice(0, 2).toUpperCase()}
        </div>
      </div>
    </header>
  );
}
