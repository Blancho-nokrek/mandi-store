"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Zap, ChevronRight } from "lucide-react";
import type { Product } from "@/types/database";
import { ProductCard } from "@/components/product/ProductCard";

interface FlashSaleSectionProps {
  products: Product[];
}

interface TimeRemaining {
  hours: string;
  minutes: string;
  seconds: string;
}

function formatTwoDigits(n: number): string {
  return String(Math.max(0, n)).padStart(2, "0");
}

function computeRemaining(targetMs: number): TimeRemaining {
  const diff = Math.max(0, targetMs - Date.now());
  const totalSeconds = Math.floor(diff / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    hours: formatTwoDigits(hours),
    minutes: formatTwoDigits(minutes),
    seconds: formatTwoDigits(seconds),
  };
}

export function FlashSaleSection({ products }: FlashSaleSectionProps) {
  const [targetMs] = useState<number>(() => {
    const firstWithEnd = products.find((p) => p.flash_sale_ends_at);
    if (firstWithEnd?.flash_sale_ends_at) {
      const parsed = new Date(firstWithEnd.flash_sale_ends_at).getTime();
      if (Number.isFinite(parsed) && parsed > Date.now()) {
        return parsed;
      }
    }
    return Date.now() + 1000 * 60 * 60 * 6 + 1000 * 60 * 42;
  });

  const [timeLeft, setTimeLeft] = useState<TimeRemaining>({
    hours: "06",
    minutes: "42",
    seconds: "00",
  });

  useEffect(() => {
    setTimeLeft(computeRemaining(targetMs));
    const timer = setInterval(() => {
      setTimeLeft(computeRemaining(targetMs));
    }, 1000);
    return () => clearInterval(timer);
  }, [targetMs]);

  if (products.length === 0) return null;

  return (
    <section className="mandi-container mt-7">
      <div className="overflow-hidden rounded-2xl border border-card-border bg-card-surface shadow-card">
        {/* Flash Sale Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-card-border bg-gradient-to-r from-sky-soft/70 via-white to-orange-50/70 px-4 py-3.5 sm:px-5">
          <div className="flex flex-wrap items-center gap-3 sm:gap-5">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-flash-accent text-white shadow-sm">
                <Zap className="h-4 w-4" fill="currentColor" />
              </div>
              <h2 className="text-base font-extrabold tracking-tight text-ink-primary sm:text-lg">
                Flash Sale
              </h2>
            </div>

            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
              <span className="hidden sm:inline">Ending in</span>
              <span className="inline-flex min-w-[30px] items-center justify-center rounded-md bg-flash-accent px-1.5 py-1 font-mono text-xs font-extrabold text-white">
                {timeLeft.hours}
              </span>
              <span className="font-bold text-flash-accent">:</span>
              <span className="inline-flex min-w-[30px] items-center justify-center rounded-md bg-flash-accent px-1.5 py-1 font-mono text-xs font-extrabold text-white">
                {timeLeft.minutes}
              </span>
              <span className="font-bold text-flash-accent">:</span>
              <span className="inline-flex min-w-[30px] items-center justify-center rounded-md bg-flash-accent px-1.5 py-1 font-mono text-xs font-extrabold text-white">
                {timeLeft.seconds}
              </span>
            </div>
          </div>

          <Link
            href="/products?flash=true"
            className="inline-flex items-center gap-1 rounded-lg border border-sky-primary px-3 py-1.5 text-xs font-bold text-sky-dark transition-colors hover:bg-sky-primary hover:text-white sm:text-sm"
          >
            Shop All Flash Deals
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Flash Products Grid */}
        <div className="p-3.5 sm:p-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {products.slice(0, 6).map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                showSoldProgress
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
