"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Smartphone,
  Headphones,
  Shirt,
  ShoppingBag,
  Home,
  ShoppingBasket,
  Sparkles,
  Watch,
  Dumbbell,
  Laptop,
  Tag,
  ArrowRight,
} from "lucide-react";
import type { Banner, Category } from "@/types/database";
import { FALLBACK_IMAGE_DATA_URL } from "@/lib/fallback-data";

interface HeroSectionProps {
  categories: Category[];
  banners: Banner[];
}

function getCategoryIcon(iconName: string | null) {
  switch (iconName) {
    case "Smartphone":
      return Smartphone;
    case "Headphones":
      return Headphones;
    case "Shirt":
      return Shirt;
    case "ShoppingBag":
      return ShoppingBag;
    case "Home":
      return Home;
    case "ShoppingBasket":
      return ShoppingBasket;
    case "Sparkles":
      return Sparkles;
    case "Watch":
      return Watch;
    case "Dumbbell":
      return Dumbbell;
    case "Laptop":
      return Laptop;
    default:
      return Tag;
  }
}

export function HeroSection({ categories, banners }: HeroSectionProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeBanners = banners.length > 0 ? banners : [];
  const count = safeBanners.length;

  useEffect(() => {
    if (count <= 1 || paused) return;
    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 5000);
    return () => clearInterval(interval);
  }, [count, paused]);

  const goPrev = () => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev - 1 + count) % count);
  };

  const goNext = () => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev + 1) % count);
  };

  return (
    <section className="mandi-container pt-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[248px_1fr]">
        {/* Left Category Sidebar (Desktop) */}
        <aside className="hidden overflow-hidden rounded-xl border border-card-border bg-card-surface shadow-card lg:flex lg:flex-col">
          <div className="border-b border-card-border bg-sky-soft/60 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-sky-dark">
            Categories
          </div>
          <ul className="flex-1 divide-y divide-slate-50 py-1">
            {categories.slice(0, 10).map((cat) => {
              const Icon = getCategoryIcon(cat.icon);
              return (
                <li key={cat.id}>
                  <Link
                    href={`/category/${cat.slug}`}
                    className="group flex items-center justify-between px-3.5 py-2 text-[13px] font-medium text-ink-primary transition-colors hover:bg-sky-soft hover:text-sky-dark"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="h-4 w-4 shrink-0 text-sky-primary transition-transform group-hover:scale-110" />
                      <span className="truncate">{cat.name}</span>
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition-colors group-hover:text-sky-primary" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Right Auto-Playing Banner Carousel */}
        <div
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          className="relative h-[220px] overflow-hidden rounded-xl border border-card-border bg-sky-dark shadow-card sm:h-[310px] lg:h-[388px]"
        >
          {safeBanners.map((banner, idx) => {
            const isActive = idx === activeIndex;
            return (
              <div
                key={banner.id}
                aria-hidden={!isActive}
                className={`absolute inset-0 transition-opacity duration-500 ${
                  isActive
                    ? "z-10 opacity-100"
                    : "pointer-events-none z-0 opacity-0"
                }`}
              >
                <img
                  src={banner.image_url || FALLBACK_IMAGE_DATA_URL}
                  alt={banner.title}
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_IMAGE_DATA_URL;
                  }}
                  className="h-full w-full object-cover"
                />

                {/* Sky Blue Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-r from-sky-950/90 via-sky-900/70 to-sky-primary/25" />

                {/* Banner Content */}
                <div className="absolute inset-0 flex flex-col justify-center px-5 py-5 sm:px-14 md:max-w-[72%] lg:px-16">
                  {banner.badge_text && (
                    <span className="mb-2 inline-flex w-fit items-center rounded-full bg-flash-accent px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-sm sm:mb-2.5 sm:text-xs">
                      {banner.badge_text}
                    </span>
                  )}
                  {idx === 0 ? (
                    <h1 className="text-lg font-extrabold leading-tight tracking-tight text-white sm:text-3xl lg:text-4xl">
                      {banner.title}
                    </h1>
                  ) : (
                    <h2 className="text-lg font-extrabold leading-tight tracking-tight text-white sm:text-3xl lg:text-4xl">
                      {banner.title}
                    </h2>
                  )}
                  {banner.subtitle && (
                    <p className="mt-2 line-clamp-2 max-w-lg text-xs text-sky-soft sm:mt-3 sm:text-sm lg:text-base">
                      {banner.subtitle}
                    </p>
                  )}
                  <div className="mt-4 sm:mt-6">
                    <Link
                      href={banner.link_url || "/products"}
                      className="inline-flex items-center gap-2 rounded-lg bg-sky-primary px-4 py-2 text-xs font-bold text-white shadow-md transition-all hover:bg-white hover:text-sky-dark sm:px-5 sm:py-2.5 sm:text-sm"
                    >
                      {banner.button_text || "Shop Now"}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Prev / Next Arrows (hidden on narrow mobile to avoid text overlap) */}
          {count > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous slide"
                className="absolute left-3 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-sm transition-colors hover:bg-sky-primary sm:flex"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next slide"
                className="absolute right-3 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-sm transition-colors hover:bg-sky-primary sm:flex"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          {/* Dots */}
          {count > 1 && (
            <div className="absolute bottom-3.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5">
              {safeBanners.map((b, idx) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    idx === activeIndex
                      ? "w-7 bg-white"
                      : "w-2 bg-white/50 hover:bg-white/80"
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Horizontal Category Pills */}
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1 lg:hidden">
        {categories.map((cat) => {
          const Icon = getCategoryIcon(cat.icon);
          return (
            <Link
              key={cat.id}
              href={`/category/${cat.slug}`}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-card-border bg-white px-3 py-1.5 text-xs font-semibold text-ink-primary shadow-sm hover:border-sky-primary hover:bg-sky-soft hover:text-sky-dark"
            >
              <Icon className="h-3.5 w-3.5 text-sky-primary" />
              {cat.name}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
