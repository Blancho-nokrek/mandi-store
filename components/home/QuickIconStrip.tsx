import React from "react";
import Link from "next/link";
import { Zap, BadgeCheck, Truck, TicketPercent, Flame } from "lucide-react";

const QUICK_ITEMS = [
  {
    label: "Flash Sale",
    sublabel: "Up to 55% Off",
    href: "/products?flash=true",
    icon: Zap,
    bgClass: "bg-orange-50 text-flash-accent group-hover:bg-flash-accent group-hover:text-white",
  },
  {
    label: "Mandi Mall",
    sublabel: "100% Authentic",
    href: "/products?sort=featured",
    icon: BadgeCheck,
    bgClass: "bg-sky-soft text-sky-dark group-hover:bg-sky-primary group-hover:text-white",
  },
  {
    label: "Free Delivery",
    sublabel: "Orders ৳2,500+",
    href: "/products?freeDelivery=true",
    icon: Truck,
    bgClass: "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-500 group-hover:text-white",
  },
  {
    label: "Daily Vouchers",
    sublabel: "Extra Savings",
    href: "/products?sort=price_asc",
    icon: TicketPercent,
    bgClass: "bg-violet-50 text-violet-600 group-hover:bg-violet-500 group-hover:text-white",
  },
  {
    label: "Top Deals",
    sublabel: "Best Sellers",
    href: "/products?sort=best_selling",
    icon: Flame,
    bgClass: "bg-rose-50 text-rose-600 group-hover:bg-rose-500 group-hover:text-white",
  },
];

export function QuickIconStrip() {
  return (
    <section className="mandi-container mt-5">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 sm:gap-3.5">
        {QUICK_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className="group flex items-center gap-3 rounded-xl border border-card-border bg-card-surface p-3 shadow-card transition-all last:col-span-2 hover:-translate-y-0.5 hover:border-sky-primary/50 hover:shadow-card-hover sm:flex-col sm:justify-center sm:py-4 sm:text-center sm:last:col-span-1"
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors sm:h-11 sm:w-11 ${item.bgClass}`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-ink-primary sm:text-sm">
                  {item.label}
                </p>
                <p className="truncate text-[11px] text-ink-secondary">
                  {item.sublabel}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
