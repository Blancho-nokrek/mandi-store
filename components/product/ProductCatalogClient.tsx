"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  SlidersHorizontal,
  X,
  Star,
  Zap,
  Truck,
  Search,
  RotateCcw,
} from "lucide-react";
import type { Category, Product } from "@/types/database";
import { ProductCard } from "@/components/product/ProductCard";
import {
  DEFAULT_STORE_SETTINGS,
  formatBDT,
  getEffectivePrice,
} from "@/lib/constants";

type SortOption =
  | "featured"
  | "price_asc"
  | "price_desc"
  | "newest"
  | "best_selling";

interface ProductCatalogClientProps {
  products: Product[];
  categories: Category[];
  initialQuery?: string;
  initialCategorySlug?: string;
  initialFlashOnly?: boolean;
  initialFreeDelivery?: boolean;
  initialSort?: string;
  lockedCategory?: Category | null;
}

function normalizeSort(value?: string): SortOption {
  if (
    value === "price_asc" ||
    value === "price_desc" ||
    value === "newest" ||
    value === "best_selling"
  ) {
    return value;
  }
  return "featured";
}

export function ProductCatalogClient({
  products,
  categories,
  initialQuery = "",
  initialCategorySlug = "",
  initialFlashOnly = false,
  initialFreeDelivery = false,
  initialSort,
  lockedCategory = null,
}: ProductCatalogClientProps) {
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(
    lockedCategory ? lockedCategory.slug : initialCategorySlug
  );
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minRating, setMinRating] = useState<number>(0);
  const [flashOnly, setFlashOnly] = useState(initialFlashOnly);
  const [freeDeliveryOnly, setFreeDeliveryOnly] = useState(initialFreeDelivery);
  const [sortBy, setSortBy] = useState<SortOption>(normalizeSort(initialSort));
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Sync filter state when URL query parameters change (e.g., Header live search or Quick Strip links)
  useEffect(() => {
    setSearchQuery(initialQuery);
    setSelectedCategory(
      lockedCategory ? lockedCategory.slug : initialCategorySlug
    );
    setFlashOnly(initialFlashOnly);
    setFreeDeliveryOnly(initialFreeDelivery);
    setSortBy(normalizeSort(initialSort));
  }, [
    initialQuery,
    initialCategorySlug,
    initialFlashOnly,
    initialFreeDelivery,
    initialSort,
    lockedCategory,
  ]);

  const freeThreshold = DEFAULT_STORE_SETTINGS.free_delivery_threshold;

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const min = minPrice.trim() ? Number(minPrice) : null;
    const max = maxPrice.trim() ? Number(maxPrice) : null;

    const list = products.filter((product) => {
      if (q) {
        const hay = `${product.name} ${product.brand ?? ""} ${
          product.short_description ?? ""
        } ${product.category?.name ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (selectedCategory) {
        const catSlug =
          product.category?.slug ??
          categories.find((c) => c.id === product.category_id)?.slug ??
          "";
        if (catSlug !== selectedCategory) return false;
      }

      const effective = getEffectivePrice(
        product.price,
        product.discount_price
      );
      if (min !== null && Number.isFinite(min) && effective < min) return false;
      if (max !== null && Number.isFinite(max) && effective > max) return false;

      if (minRating > 0 && Number(product.rating_avg || 0) < minRating) {
        return false;
      }

      if (flashOnly && !product.is_flash_sale) return false;

      if (freeDeliveryOnly && effective < freeThreshold) return false;

      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      const priceA = getEffectivePrice(a.price, a.discount_price);
      const priceB = getEffectivePrice(b.price, b.discount_price);
      switch (sortBy) {
        case "price_asc":
          return priceA - priceB;
        case "price_desc":
          return priceB - priceA;
        case "newest":
          return (
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          );
        case "best_selling":
          return (b.sold_count || 0) - (a.sold_count || 0);
        case "featured":
        default:
          return (
            Number(b.is_featured) - Number(a.is_featured) ||
            (b.sold_count || 0) - (a.sold_count || 0)
          );
      }
    });

    return sorted;
  }, [
    products,
    categories,
    searchQuery,
    selectedCategory,
    minPrice,
    maxPrice,
    minRating,
    flashOnly,
    freeDeliveryOnly,
    sortBy,
    freeThreshold,
  ]);

  const activeFilterCount =
    (searchQuery.trim() ? 1 : 0) +
    (!lockedCategory && selectedCategory ? 1 : 0) +
    (minPrice.trim() || maxPrice.trim() ? 1 : 0) +
    (minRating > 0 ? 1 : 0) +
    (flashOnly ? 1 : 0) +
    (freeDeliveryOnly ? 1 : 0);

  const resetFilters = () => {
    setSearchQuery("");
    if (!lockedCategory) setSelectedCategory("");
    setMinPrice("");
    setMaxPrice("");
    setMinRating(0);
    setFlashOnly(false);
    setFreeDeliveryOnly(false);
    setSortBy("featured");
  };

  const renderFilterSidebar = () => (
    <div className="space-y-5">
      {/* Search within results */}
      <div>
        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-secondary">
          Keyword
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by name or brand..."
            className="input-field pl-9 text-xs"
          />
        </div>
      </div>

      {/* Categories */}
      {!lockedCategory && (
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-secondary">
            Category
          </p>
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setSelectedCategory("")}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                selectedCategory === ""
                  ? "bg-sky-soft font-bold text-sky-dark"
                  : "text-ink-primary hover:bg-slate-100"
              }`}
            >
              <span>All Categories</span>
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                  selectedCategory === cat.slug
                    ? "bg-sky-soft font-bold text-sky-dark"
                    : "text-ink-primary hover:bg-slate-100"
                }`}
              >
                <span className="truncate">{cat.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Price Range */}
      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-secondary">
          Price Range (BDT ৳)
        </p>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min={0}
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="Min ৳"
            className="input-field px-2.5 py-2 text-xs"
          />
          <input
            type="number"
            min={0}
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max ৳"
            className="input-field px-2.5 py-2 text-xs"
          />
        </div>
      </div>

      {/* Minimum Rating */}
      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-secondary">
          Minimum Rating
        </p>
        <div className="space-y-1.5">
          {[4, 3, 0].map((rating) => (
            <button
              key={rating}
              type="button"
              onClick={() => setMinRating(rating)}
              className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                minRating === rating
                  ? "bg-sky-soft font-bold text-sky-dark"
                  : "text-ink-primary hover:bg-slate-100"
              }`}
            >
              {rating > 0 ? (
                <>
                  <span className="inline-flex items-center gap-0.5 text-amber-400">
                    {Array.from({ length: rating }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5" fill="currentColor" />
                    ))}
                  </span>
                  <span>{rating}★ &amp; Up</span>
                </>
              ) : (
                <span>Any Rating</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Special Flags */}
      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-secondary">
          Deals &amp; Delivery
        </p>
        <div className="space-y-2">
          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-card-border px-3 py-2 text-xs font-medium text-ink-primary hover:border-sky-primary/40">
            <input
              type="checkbox"
              checked={flashOnly}
              onChange={(e) => setFlashOnly(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-sky-primary focus:ring-sky-primary"
            />
            <Zap className="h-3.5 w-3.5 text-flash-accent" />
            <span>Flash Sale Deals</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-card-border px-3 py-2 text-xs font-medium text-ink-primary hover:border-sky-primary/40">
            <input
              type="checkbox"
              checked={freeDeliveryOnly}
              onChange={(e) => setFreeDeliveryOnly(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-sky-primary focus:ring-sky-primary"
            />
            <Truck className="h-3.5 w-3.5 text-emerald-600" />
            <span>Free Delivery ({formatBDT(freeThreshold)}+)</span>
          </label>
        </div>
      </div>

      {activeFilterCount > 0 && (
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-ink-secondary hover:bg-slate-100 hover:text-ink-primary"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset All Filters
        </button>
      )}
    </div>
  );

  return (
    <div className="mandi-container py-5">
      {/* Breadcrumb & Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <nav className="flex items-center gap-1.5 text-xs text-ink-secondary">
            <Link href="/" className="hover:text-sky-primary">
              Home
            </Link>
            <span>/</span>
            {lockedCategory ? (
              <>
                <Link href="/products" className="hover:text-sky-primary">
                  Products
                </Link>
                <span>/</span>
                <span className="font-semibold text-ink-primary">
                  {lockedCategory.name}
                </span>
              </>
            ) : (
              <span className="font-semibold text-ink-primary">
                All Products
              </span>
            )}
          </nav>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-ink-primary sm:text-2xl">
            {lockedCategory
              ? lockedCategory.name
              : flashOnly
              ? "Flash Sale Deals"
              : searchQuery.trim()
              ? `Search Results for "${searchQuery.trim()}"`
              : "Explore Mandi Store"}
          </h1>
          {lockedCategory?.description && (
            <p className="mt-0.5 text-xs text-ink-secondary sm:text-sm">
              {lockedCategory.description}
            </p>
          )}
        </div>

        {/* Sort & Mobile Filter Trigger */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-card-border bg-white px-3 py-2 text-xs font-semibold text-ink-primary shadow-sm lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4 text-sky-primary" />
            Filters
            {activeFilterCount > 0 && (
              <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-sky-primary px-1 text-[10px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>

          <div className="flex items-center gap-2">
            <label
              htmlFor="catalog-sort"
              className="hidden text-xs font-semibold text-ink-secondary sm:inline"
            >
              Sort by:
            </label>
            <select
              id="catalog-sort"
              value={sortBy}
              onChange={(e) => setSortBy(normalizeSort(e.target.value))}
              className="rounded-lg border border-card-border bg-white px-3 py-2 text-xs font-semibold text-ink-primary shadow-sm focus:border-sky-primary focus:outline-none focus:ring-2 focus:ring-sky-primary/20"
            >
              <option value="featured">Featured</option>
              <option value="best_selling">Best Selling</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_1fr]">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-[120px] rounded-xl border border-card-border bg-card-surface p-4 shadow-card">
            <div className="mb-4 flex items-center justify-between border-b border-card-border pb-3">
              <h2 className="flex items-center gap-2 text-sm font-bold text-ink-primary">
                <SlidersHorizontal className="h-4 w-4 text-sky-primary" />
                Filters
              </h2>
              <span className="text-xs font-medium text-ink-secondary">
                {filteredProducts.length} items
              </span>
            </div>
            {renderFilterSidebar()}
          </div>
        </aside>

        {/* Results Grid */}
        <div>
          <div className="mb-3 flex items-center justify-between rounded-xl border border-card-border bg-white px-4 py-2.5 text-xs text-ink-secondary shadow-sm">
            <span>
              Showing{" "}
              <strong className="text-ink-primary">
                {filteredProducts.length}
              </strong>{" "}
              {filteredProducts.length === 1 ? "product" : "products"}
            </span>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="font-semibold text-sky-dark hover:underline"
              >
                Clear filters ({activeFilterCount})
              </button>
            )}
          </div>

          {filteredProducts.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  showSoldProgress={flashOnly || product.is_flash_sale}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-card-border bg-white px-6 py-16 text-center shadow-card">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-soft text-sky-primary">
                <Search className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-base font-bold text-ink-primary">
                No products match your filters
              </h3>
              <p className="mt-1 max-w-sm text-xs text-ink-secondary">
                Try adjusting your price range, clearing search keywords, or
                exploring other categories.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="btn-sky mt-5"
              >
                Reset Filters
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative z-10 flex h-full w-full max-w-xs flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-card-border px-4 py-3.5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-ink-primary">
                <SlidersHorizontal className="h-4 w-4 text-sky-primary" />
                Filter Products
              </h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close filters"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {renderFilterSidebar()}
            </div>
            <div className="border-t border-card-border p-4">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="btn-sky w-full"
              >
                Show {filteredProducts.length} Products
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
