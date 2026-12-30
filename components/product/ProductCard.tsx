"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ShoppingCart, Star, Zap, Check } from "lucide-react";
import type { Product } from "@/types/database";
import { useCart } from "@/hooks/useCart";
import { useToast } from "@/components/providers/ToastProvider";
import {
  calculateDiscountPercent,
  formatBDT,
  getEffectivePrice,
} from "@/lib/constants";
import { FALLBACK_IMAGE_DATA_URL, getSafeImageUrl } from "@/lib/fallback-data";

interface ProductCardProps {
  product: Product;
  showSoldProgress?: boolean;
}

export function ProductCard({
  product,
  showSoldProgress = false,
}: ProductCardProps) {
  const { addItem } = useCart();
  const { success, error } = useToast();
  const [imgSrc, setImgSrc] = useState<string>(getSafeImageUrl(product.images));
  const [adding, setAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const effectivePrice = getEffectivePrice(
    product.price,
    product.discount_price
  );
  const discountPercent = calculateDiscountPercent(
    product.price,
    product.discount_price
  );
  const outOfStock = product.stock <= 0;

  const totalUnits = Math.max(product.sold_count + product.stock, 1);
  const soldRatio = Math.min(
    96,
    Math.max(12, Math.round((product.sold_count / totalUnits) * 100))
  );

  const handleQuickAdd = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (outOfStock || adding) return;

    const defaultVariants: Record<string, string> = {};
    for (const variant of product.variants ?? []) {
      if (variant.options && variant.options.length > 0) {
        defaultVariants[variant.name] = variant.options[0].value;
      }
    }

    try {
      setAdding(true);
      await addItem(product, 1, defaultVariants);
      setJustAdded(true);
      success("Added to Cart", `${product.name} added to your cart.`);
      setTimeout(() => setJustAdded(false), 1400);
    } catch {
      error("Could not add to cart", "Please try again.");
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="group flex flex-col overflow-hidden rounded-xl border border-card-border bg-card-surface shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-primary/40 hover:shadow-card-hover">
      {/* Product Image */}
      <Link
        href={`/products/${product.slug}`}
        className="relative block aspect-square w-full overflow-hidden bg-slate-100"
      >
        <img
          src={imgSrc}
          alt={product.name}
          loading="lazy"
          onError={() => {
            if (imgSrc !== FALLBACK_IMAGE_DATA_URL) {
              setImgSrc(FALLBACK_IMAGE_DATA_URL);
            }
          }}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />

        {/* Discount Badge */}
        {discountPercent > 0 && (
          <span className="absolute left-2 top-2 inline-flex items-center rounded-md bg-flash-accent px-1.5 py-0.5 text-[11px] font-extrabold text-white shadow-sm">
            -{discountPercent}%
          </span>
        )}

        {/* Flash Sale indicator */}
        {product.is_flash_sale && (
          <span className="absolute right-2 top-2 inline-flex items-center gap-0.5 rounded-md bg-sky-primary/90 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
            <Zap className="h-3 w-3" fill="currentColor" />
            Flash
          </span>
        )}

        {/* Out of stock overlay */}
        {outOfStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/50">
            <span className="rounded-md bg-white px-2.5 py-1 text-xs font-bold text-ink-primary">
              Out of Stock
            </span>
          </div>
        )}
      </Link>

      {/* Product Info */}
      <div className="flex flex-1 flex-col p-2.5 sm:p-3">
        <Link
          href={`/products/${product.slug}`}
          className="line-clamp-2 min-h-[2.4rem] text-xs font-medium leading-snug text-ink-primary transition-colors group-hover:text-sky-dark sm:text-[13px]"
        >
          {product.name}
        </Link>

        {/* Price Row */}
        <div className="mt-2 flex flex-wrap items-baseline gap-1.5">
          <span className="text-sm font-extrabold text-sky-dark sm:text-base">
            {formatBDT(effectivePrice)}
          </span>
          {discountPercent > 0 && (
            <span className="text-[11px] text-slate-400 line-through">
              {formatBDT(product.price)}
            </span>
          )}
        </div>

        {/* Rating & Sold Row */}
        <div className="mt-1.5 flex items-center justify-between gap-1 text-[11px] text-ink-secondary">
          <span className="inline-flex items-center gap-0.5 font-medium">
            <Star
              className="h-3 w-3 text-amber-400"
              fill="currentColor"
            />
            <span className="text-ink-primary">
              {Number(product.rating_avg || 0).toFixed(1)}
            </span>
            <span className="text-slate-400">({product.rating_count})</span>
          </span>
          <span className="truncate text-[11px] text-slate-500">
            {product.sold_count} sold
          </span>
        </div>

        {/* Optional Flash Sale Progress Bar */}
        {showSoldProgress && (
          <div className="mt-2">
            <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-orange-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-flash-accent to-amber-500 transition-all"
                style={{ width: `${soldRatio}%` }}
              />
              <span className="absolute inset-0 flex items-center justify-center text-[9px] font-bold uppercase tracking-wide text-slate-900">
                {soldRatio >= 80 ? "Almost Gone" : `${soldRatio}% Claimed`}
              </span>
            </div>
          </div>
        )}

        {/* Quick Add to Cart Button */}
        <button
          type="button"
          disabled={outOfStock || adding}
          onClick={handleQuickAdd}
          className={`mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            justAdded
              ? "bg-emerald-500 text-white"
              : outOfStock
              ? "cursor-not-allowed bg-slate-100 text-slate-400"
              : "bg-sky-soft text-sky-dark hover:bg-sky-primary hover:text-white"
          }`}
        >
          {justAdded ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Added
            </>
          ) : (
            <>
              <ShoppingCart className="h-3.5 w-3.5" />
              {outOfStock ? "Sold Out" : adding ? "Adding..." : "Add to Cart"}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
