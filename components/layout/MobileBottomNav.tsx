"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutGrid, ShoppingCart, User } from "lucide-react";
import { useCart } from "@/hooks/useCart";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { itemCount } = useCart();

  const items = [
    { href: "/", label: "Home", icon: Home, active: pathname === "/" },
    {
      href: "/products",
      label: "Categories",
      icon: LayoutGrid,
      active:
        pathname.startsWith("/products") || pathname.startsWith("/category"),
    },
    {
      href: "/cart",
      label: "Cart",
      icon: ShoppingCart,
      active: pathname.startsWith("/cart") || pathname.startsWith("/checkout"),
      badge: itemCount,
    },
    {
      href: "/account",
      label: "Account",
      icon: User,
      active:
        pathname.startsWith("/account") ||
        pathname.startsWith("/login") ||
        pathname.startsWith("/signup") ||
        pathname.startsWith("/auth"),
    },
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-card-border bg-white/95 backdrop-blur md:hidden"
    >
      <div className="grid h-16 grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                item.active
                  ? "text-sky-primary"
                  : "text-ink-secondary hover:text-sky-dark"
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" strokeWidth={item.active ? 2.4 : 2} />
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-flash-accent px-1 text-[9px] font-extrabold leading-none text-white">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
              {item.active && (
                <span className="absolute top-0 h-0.5 w-10 rounded-b-full bg-sky-primary" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
