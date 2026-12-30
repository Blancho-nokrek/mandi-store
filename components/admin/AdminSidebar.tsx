"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  FolderTree,
  Image as ImageIcon,
  TicketPercent,
  Settings,
  ShieldCheck,
  Store,
  LogOut,
  ChevronLeft,
  ChevronRight,
  X,
  Crown,
} from "lucide-react";
import { SITE_NAME } from "@/lib/constants";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { AdminHeader } from "./AdminHeader";

export interface AdminNavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  superAdminOnly?: boolean;
}

const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard },
  { label: "Products", href: "/admin/products", icon: Package },
  { label: "Orders", href: "/admin/orders", icon: ShoppingCart },
  { label: "Categories", href: "/admin/categories", icon: FolderTree },
  { label: "Banners", href: "/admin/banners", icon: ImageIcon },
  { label: "Coupons", href: "/admin/coupons", icon: TicketPercent },
  { label: "Settings", href: "/admin/settings", icon: Settings },
  {
    label: "Users & Roles",
    href: "/admin/users",
    icon: ShieldCheck,
    superAdminOnly: true,
  },
];

interface AdminSidebarProps {
  isSuperAdmin: boolean;
  userName: string;
  userEmail: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AdminSidebar({
  isSuperAdmin,
  userName,
  userEmail,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const visibleItems = ADMIN_NAV_ITEMS.filter(
    (item) => !item.superAdminOnly || isSuperAdmin
  );

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      if (isSupabaseConfigured()) {
        const supabase = createClient();
        await supabase.auth.signOut();
      }
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-white text-ink-primary">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-card-border bg-gradient-to-r from-sky-primary to-sky-dark px-4 text-white">
        <Link
          href="/admin"
          onClick={isMobile ? onCloseMobile : undefined}
          className="flex min-w-0 items-center gap-2.5"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/20 font-bold text-white backdrop-blur-sm">
            M
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold leading-tight">
                {SITE_NAME}
              </p>
              <p className="truncate text-[11px] text-sky-100">
                {isSuperAdmin ? "Super Admin Panel" : "Admin Console"}
              </p>
            </div>
          )}
        </Link>

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-white/90 hover:bg-white/15"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden rounded-lg p-1.5 text-white/90 hover:bg-white/15 lg:inline-flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={isMobile ? onCloseMobile : undefined}
              title={collapsed && !isMobile ? item.label : undefined}
              className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                active
                  ? "bg-sky-primary text-white shadow-sm shadow-sky-primary/25"
                  : "text-ink-secondary hover:bg-sky-soft/70 hover:text-sky-dark"
              } ${collapsed && !isMobile ? "justify-center px-2" : ""}`}
            >
              <Icon
                className={`h-5 w-5 shrink-0 ${
                  active
                    ? "text-white"
                    : item.superAdminOnly
                    ? "text-amber-500 group-hover:text-sky-dark"
                    : "text-slate-400 group-hover:text-sky-dark"
                }`}
              />
              {(!collapsed || isMobile) && (
                <span className="truncate">{item.label}</span>
              )}
              {(!collapsed || isMobile) && item.superAdminOnly && (
                <span
                  className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-amber-100 text-amber-700"
                  }`}
                >
                  SUPER
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Profile & Actions */}
      <div className="border-t border-card-border p-3">
        {(!collapsed || isMobile) && (
          <div className="mb-3 rounded-xl bg-slate-50 p-2.5">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-soft text-xs font-bold text-sky-dark">
                {(userName || userEmail || "A").slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-ink-primary">
                  {userName || "Admin User"}
                </p>
                <p className="truncate text-[11px] text-ink-secondary">
                  {userEmail}
                </p>
              </div>
            </div>
            {isSuperAdmin && (
              <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                <Crown className="h-3 w-3" />
                Permanent Super Admin
              </div>
            )}
          </div>
        )}

        <div className="space-y-1">
          <Link
            href="/"
            onClick={isMobile ? onCloseMobile : undefined}
            title={collapsed && !isMobile ? "View Storefront" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-ink-secondary transition-colors hover:bg-sky-soft/60 hover:text-sky-dark ${
              collapsed && !isMobile ? "justify-center px-2" : ""
            }`}
          >
            <Store className="h-4 w-4 shrink-0" />
            {(!collapsed || isMobile) && <span>View Storefront</span>}
          </Link>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            title={collapsed && !isMobile ? "Sign Out" : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-60 ${
              collapsed && !isMobile ? "justify-center px-2" : ""
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {(!collapsed || isMobile) && (
              <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden shrink-0 border-r border-card-border bg-white transition-all duration-200 lg:block ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}

interface AdminShellProps {
  isSuperAdmin: boolean;
  userName: string;
  userEmail: string;
  userRole: string;
  children: React.ReactNode;
}

export function AdminShell({
  isSuperAdmin,
  userName,
  userEmail,
  userRole,
  children,
}: AdminShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-page-bg text-ink-primary">
      <AdminSidebar
        isSuperAdmin={isSuperAdmin}
        userName={userName}
        userEmail={userEmail}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AdminHeader
          isSuperAdmin={isSuperAdmin}
          userName={userName}
          userEmail={userEmail}
          userRole={userRole}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
