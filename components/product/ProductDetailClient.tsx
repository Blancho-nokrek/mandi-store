"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Star,
  Heart,
  ShoppingCart,
  Zap,
  Truck,
  ShieldCheck,
  RotateCcw,
  CheckCircle2,
  Minus,
  Plus,
  MapPin,
  BadgeCheck,
  Send,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import type { Product, Review } from "@/types/database";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useCart } from "@/hooks/useCart";
import { useToast } from "@/components/providers/ToastProvider";
import {
  DEFAULT_STORE_SETTINGS,
  calculateDiscountPercent,
  formatBDT,
  getEffectivePrice,
} from "@/lib/constants";
import { FALLBACK_IMAGE_DATA_URL } from "@/lib/fallback-data";
import { ProductCard } from "@/components/product/ProductCard";

interface ProductDetailClientProps {
  product: Product;
  initialReviews: Review[];
  relatedProducts: Product[];
}

export function ProductDetailClient({
  product,
  initialReviews,
  relatedProducts,
}: ProductDetailClientProps) {
  const router = useRouter();
  const { addItem } = useCart();
  const { success, error, info } = useToast();

  const gallery = useMemo(() => {
    const valid = (product.images ?? []).filter((u) => u && u.trim().length > 0);
    return valid.length > 0 ? valid : [FALLBACK_IMAGE_DATA_URL];
  }, [product.images]);

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedVariants, setSelectedVariants] = useState<
    Record<string, string>
  >(() => {
    const defaults: Record<string, string> = {};
    for (const group of product.variants ?? []) {
      if (group.options && group.options.length > 0) {
        defaults[group.name] = group.options[0].value;
      }
    }
    return defaults;
  });

  const [quantity, setQuantity] = useState(1);
  const [submittingCart, setSubmittingCart] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [wishlisted, setWishlisted] = useState(false);
  const [wishlistLoading, setWishlistLoading] = useState(false);

  const [reviews, setReviews] = useState<Review[]>(initialReviews);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  // Load current user & wishlist status
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();

    const loadUserAndWishlist = async () => {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();
      setUser(authUser ?? null);

      if (authUser) {
        const { data } = await supabase
          .from("wishlist")
          .select("id")
          .eq("user_id", authUser.id)
          .eq("product_id", product.id)
          .maybeSingle();
        setWishlisted(Boolean(data));
      }
    };

    void loadUserAndWishlist();
  }, [product.id]);

  // Compute variant price delta
  const variantDelta = useMemo(() => {
    let delta = 0;
    for (const group of product.variants ?? []) {
      const chosenValue = selectedVariants[group.name];
      const match = group.options?.find((o) => o.value === chosenValue);
      if (match?.price_delta) {
        delta += match.price_delta;
      }
    }
    return delta;
  }, [product.variants, selectedVariants]);

  const baseEffectivePrice = getEffectivePrice(
    product.price,
    product.discount_price
  );
  const finalUnitPrice = Math.max(0, baseEffectivePrice + variantDelta);
  const originalUnitPrice = Math.max(0, product.price + variantDelta);
  const discountPercent = calculateDiscountPercent(
    originalUnitPrice,
    finalUnitPrice < originalUnitPrice ? finalUnitPrice : null
  );

  const outOfStock = product.stock <= 0;
  const lowStock = product.stock > 0 && product.stock <= 10;

  const handleAddToCart = async (redirectToCheckout = false) => {
    if (outOfStock || submittingCart) return;
    try {
      setSubmittingCart(true);
      await addItem(product, quantity, selectedVariants);
      if (redirectToCheckout) {
        router.push("/checkout");
      } else {
        success(
          "Added to Cart",
          `${quantity} × ${product.name} added to your cart.`
        );
      }
    } catch {
      error("Cart Error", "Could not add this product to your cart.");
    } finally {
      setSubmittingCart(false);
    }
  };

  const handleToggleWishlist = async () => {
    if (wishlistLoading) return;

    if (!isSupabaseConfigured()) {
      setWishlisted((prev) => !prev);
      info(
        wishlisted ? "Removed from Wishlist" : "Saved to Wishlist",
        "Connect Supabase to sync wishlist across devices."
      );
      return;
    }

    if (!user) {
      info("Sign in required", "Please log in to save items to your wishlist.");
      router.push(`/login?redirect=${encodeURIComponent(`/products/${product.slug}`)}`);
      return;
    }

    try {
      setWishlistLoading(true);
      const supabase = createClient();
      if (wishlisted) {
        await supabase
          .from("wishlist")
          .delete()
          .eq("user_id", user.id)
          .eq("product_id", product.id);
        setWishlisted(false);
        info("Removed from Wishlist", product.name);
      } else {
        const { error: insertError } = await supabase.from("wishlist").insert({
          user_id: user.id,
          product_id: product.id,
        });
        if (insertError) throw insertError;
        setWishlisted(true);
        success("Saved to Wishlist", product.name);
      }
    } catch {
      error("Wishlist Error", "Unable to update your wishlist right now.");
    } finally {
      setWishlistLoading(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewComment.trim()) {
      error("Review required", "Please write a short comment before posting.");
      return;
    }

    if (!isSupabaseConfigured()) {
      const localReview: Review = {
        id: `local-${Date.now()}`,
        product_id: product.id,
        user_id: "guest-demo",
        rating: reviewRating,
        title: reviewTitle.trim() || null,
        comment: reviewComment.trim(),
        is_verified_purchase: false,
        created_at: new Date().toISOString(),
        profile: { full_name: "Mandi Shopper", avatar_url: null },
      };
      setReviews((prev) => [localReview, ...prev]);
      setReviewTitle("");
      setReviewComment("");
      setReviewRating(5);
      success("Review posted", "Thank you for sharing your feedback!");
      return;
    }

    if (!user) {
      info("Sign in required", "Please log in to submit a product review.");
      router.push(`/login?redirect=${encodeURIComponent(`/products/${product.slug}`)}`);
      return;
    }

    try {
      setSubmittingReview(true);
      const supabase = createClient();
      const { data, error: insertError } = await supabase
        .from("reviews")
        .insert({
          product_id: product.id,
          user_id: user.id,
          rating: reviewRating,
          title: reviewTitle.trim() || null,
          comment: reviewComment.trim(),
        })
        .select("*, profile:profiles(full_name, avatar_url)")
        .single();

      if (insertError) throw insertError;
      if (data) {
        setReviews((prev) => [data as Review, ...prev]);
      }
      setReviewTitle("");
      setReviewComment("");
      setReviewRating(5);
      success("Review submitted", "Thank you for reviewing this product!");
    } catch {
      error(
        "Could not submit review",
        "You may have already reviewed this product or need to try again."
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  // Star distribution for summary
  const ratingDistribution = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of reviews) {
      const star = Math.min(5, Math.max(1, Math.round(r.rating)));
      counts[star] = (counts[star] ?? 0) + 1;
    }
    return counts;
  }, [reviews]);

  const totalReviewCount = reviews.length || product.rating_count || 0;
  const computedAvg =
    reviews.length > 0
      ? reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length
      : Number(product.rating_avg || 0);

  return (
    <div className="mandi-container py-5">
      {/* Breadcrumb */}
      <nav className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-ink-secondary">
        <Link href="/" className="hover:text-sky-primary">
          Home
        </Link>
        <span>/</span>
        <Link href="/products" className="hover:text-sky-primary">
          Products
        </Link>
        {product.category && (
          <>
            <span>/</span>
            <Link
              href={`/category/${product.category.slug}`}
              className="hover:text-sky-primary"
            >
              {product.category.name}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="truncate font-semibold text-ink-primary">
          {product.name}
        </span>
      </nav>

      {/* Main 3-Column Daraz-Style Product Card */}
      <div className="grid grid-cols-1 gap-5 rounded-2xl border border-card-border bg-card-surface p-4 shadow-card lg:grid-cols-[380px_1fr_290px] lg:p-6">
        {/* Column 1: Multi-Image Gallery */}
        <div>
          <div className="relative aspect-square overflow-hidden rounded-xl border border-card-border bg-slate-50">
            <img
              src={gallery[activeImageIndex] ?? FALLBACK_IMAGE_DATA_URL}
              alt={product.name}
              onError={(e) => {
                e.currentTarget.src = FALLBACK_IMAGE_DATA_URL;
              }}
              className="h-full w-full object-cover"
            />
            {discountPercent > 0 && (
              <span className="absolute left-3 top-3 rounded-lg bg-flash-accent px-2.5 py-1 text-xs font-extrabold text-white shadow-sm">
                -{discountPercent}% OFF
              </span>
            )}
            {product.is_flash_sale && (
              <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg bg-sky-primary px-2.5 py-1 text-xs font-bold text-white shadow-sm">
                <Zap className="h-3.5 w-3.5" fill="currentColor" />
                Flash Sale
              </span>
            )}
          </div>

          {/* Thumbnails */}
          {gallery.length > 1 && (
            <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
              {gallery.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                    idx === activeImageIndex
                      ? "border-sky-primary ring-2 ring-sky-primary/25"
                      : "border-card-border opacity-75 hover:opacity-100"
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt={`${product.name} thumbnail ${idx + 1}`}
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_IMAGE_DATA_URL;
                    }}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Column 2: Product Core Info & Actions */}
        <div className="flex flex-col">
          {/* Brand & Stock Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-ink-secondary">
              {product.brand && (
                <span className="inline-flex items-center gap-1 rounded-md bg-sky-soft px-2 py-0.5 font-bold text-sky-dark">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  {product.brand}
                </span>
              )}
              {product.sku && (
                <span className="font-mono text-[11px] text-slate-400">
                  SKU: {product.sku}
                </span>
              )}
            </div>

            {outOfStock ? (
              <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-600">
                Out of Stock
              </span>
            ) : lowStock ? (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                Only {product.stock} left!
              </span>
            ) : (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                In Stock ({product.stock})
              </span>
            )}
          </div>

          <h1 className="mt-2.5 text-xl font-extrabold leading-snug text-ink-primary sm:text-2xl">
            {product.name}
          </h1>

          {/* Rating & Sold Summary */}
          <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
            <a
              href="#customer-reviews"
              className="inline-flex items-center gap-1 font-semibold text-ink-primary hover:text-sky-dark"
            >
              <span className="inline-flex items-center text-amber-400">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className="h-3.5 w-3.5"
                    fill={i < Math.round(computedAvg) ? "currentColor" : "none"}
                  />
                ))}
              </span>
              <span>{computedAvg.toFixed(1)}</span>
              <span className="text-sky-dark">
                ({totalReviewCount} ratings)
              </span>
            </a>
            <span className="text-slate-300">|</span>
            <span>{product.sold_count} Sold</span>
          </div>

          {product.short_description && (
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
              {product.short_description}
            </p>
          )}

          {/* Price Block */}
          <div className="mt-4 rounded-xl bg-sky-soft/45 p-4">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="text-2xl font-extrabold text-sky-dark sm:text-3xl">
                {formatBDT(finalUnitPrice)}
              </span>
              {discountPercent > 0 && (
                <>
                  <span className="text-sm text-slate-400 line-through">
                    {formatBDT(originalUnitPrice)}
                  </span>
                  <span className="rounded bg-flash-accent/15 px-2 py-0.5 text-xs font-extrabold text-flash-accent">
                    Save {formatBDT(originalUnitPrice - finalUnitPrice)}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Interactive Variant Selector */}
          {product.variants && product.variants.length > 0 && (
            <div className="mt-5 space-y-4">
              {product.variants.map((group) => (
                <div key={group.name}>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-secondary">
                    {group.name}:{" "}
                    <span className="text-ink-primary">
                      {selectedVariants[group.name]}
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {group.options.map((option) => {
                      const active =
                        selectedVariants[group.name] === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() =>
                            setSelectedVariants((prev) => ({
                              ...prev,
                              [group.name]: option.value,
                            }))
                          }
                          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                            active
                              ? "border-sky-primary bg-sky-soft text-sky-dark ring-2 ring-sky-primary/20"
                              : "border-card-border bg-white text-ink-primary hover:border-sky-primary/50"
                          }`}
                        >
                          {option.hex && (
                            <span
                              className="h-4 w-4 rounded-full border border-slate-300 shadow-inner"
                              style={{ backgroundColor: option.hex }}
                            />
                          )}
                          <span>{option.label}</span>
                          {option.price_delta ? (
                            <span className="text-[11px] text-ink-secondary">
                              (+{formatBDT(option.price_delta)})
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Quantity Stepper */}
          <div className="mt-5 flex items-center gap-4">
            <span className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
              Quantity
            </span>
            <div className="inline-flex items-center rounded-lg border border-card-border bg-white">
              <button
                type="button"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="flex h-9 w-9 items-center justify-center text-ink-primary hover:bg-slate-100 disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center text-sm font-bold text-ink-primary">
                {quantity}
              </span>
              <button
                type="button"
                disabled={outOfStock || quantity >= product.stock}
                onClick={() =>
                  setQuantity((q) => Math.min(product.stock, q + 1))
                }
                aria-label="Increase quantity"
                className="flex h-9 w-9 items-center justify-center text-ink-primary hover:bg-slate-100 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* CTA Buttons Row */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={outOfStock || submittingCart}
              onClick={() => void handleAddToCart(false)}
              className="btn-sky flex-1 py-3 text-sm"
            >
              <ShoppingCart className="h-4 w-4" />
              {outOfStock
                ? "Out of Stock"
                : submittingCart
                ? "Adding..."
                : "Add to Cart"}
            </button>
            <button
              type="button"
              disabled={outOfStock || submittingCart}
              onClick={() => void handleAddToCart(true)}
              className="btn-flash flex-1 py-3 text-sm"
            >
              <Zap className="h-4 w-4" />
              Buy Now
            </button>
            <button
              type="button"
              disabled={wishlistLoading}
              onClick={() => void handleToggleWishlist()}
              aria-label={
                wishlisted ? "Remove from wishlist" : "Add to wishlist"
              }
              className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                wishlisted
                  ? "border-rose-200 bg-rose-50 text-rose-500"
                  : "border-card-border bg-white text-ink-secondary hover:border-rose-200 hover:text-rose-500"
              }`}
            >
              <Heart
                className="h-5 w-5"
                fill={wishlisted ? "currentColor" : "none"}
              />
            </button>
          </div>
        </div>

        {/* Column 3: Delivery & Payment Sidebar */}
        <aside className="rounded-xl border border-card-border bg-page-bg/70 p-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
            Delivery &amp; Service
          </h2>

          <div className="mt-3 space-y-3.5 text-xs">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sky-primary" />
              <div>
                <p className="font-bold text-ink-primary">
                  Inside Dhaka (24-48 Hours)
                </p>
                <p className="text-ink-secondary">
                  Delivery Fee:{" "}
                  <strong className="text-ink-primary">
                    {formatBDT(DEFAULT_STORE_SETTINGS.delivery_fee_inside_dhaka)}
                  </strong>
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-sky-primary" />
              <div>
                <p className="font-bold text-ink-primary">
                  Outside Dhaka (2-4 Days)
                </p>
                <p className="text-ink-secondary">
                  Delivery Fee:{" "}
                  <strong className="text-ink-primary">
                    {formatBDT(
                      DEFAULT_STORE_SETTINGS.delivery_fee_outside_dhaka
                    )}
                  </strong>
                </p>
                <p className="mt-1 font-semibold text-emerald-600">
                  Free Delivery on orders over{" "}
                  {formatBDT(DEFAULT_STORE_SETTINGS.free_delivery_threshold)}
                </p>
              </div>
            </div>

            <div className="border-t border-card-border pt-3">
              <div className="flex items-start gap-2.5">
                <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-sky-primary" />
                <div>
                  <p className="font-bold text-ink-primary">
                    7-Day Easy Return
                  </p>
                  <p className="text-ink-secondary">
                    Change of mind or defective item replacement
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-primary" />
              <div>
                <p className="font-bold text-ink-primary">
                  Mandi Buyer Protection
                </p>
                <p className="text-ink-secondary">
                  100% authentic product verified before dispatch
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 border-t border-card-border pt-3.5">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
              Accepted Payments
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <span className="rounded-md border border-sky-200 bg-sky-soft px-2.5 py-1 text-[11px] font-bold text-sky-dark">
                Cash on Delivery
              </span>
              <span className="rounded-md border border-pink-200 bg-pink-50 px-2.5 py-1 text-[11px] font-bold text-pink-700">
                bKash
              </span>
              <span className="rounded-md border border-orange-200 bg-orange-50 px-2.5 py-1 text-[11px] font-bold text-orange-700">
                Nagad
              </span>
              <span className="rounded-md border border-purple-200 bg-purple-50 px-2.5 py-1 text-[11px] font-bold text-purple-700">
                Rocket
              </span>
            </div>
          </div>
        </aside>
      </div>

      {/* Product Description */}
      <section className="mt-6 rounded-2xl border border-card-border bg-card-surface p-5 shadow-card sm:p-6">
        <h2 className="text-base font-extrabold text-ink-primary sm:text-lg">
          Product Details &amp; Highlights
        </h2>
        <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
          {product.description ||
            product.short_description ||
            "Authentic Mandi Store product with nationwide Bangladesh delivery."}
        </div>
      </section>

      {/* Customer Reviews Section */}
      <section
        id="customer-reviews"
        className="mt-6 rounded-2xl border border-card-border bg-card-surface p-5 shadow-card sm:p-6"
      >
        <h2 className="text-base font-extrabold text-ink-primary sm:text-lg">
          Verified Customer Reviews
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-[280px_1fr]">
          {/* Rating Summary & Distribution */}
          <div className="rounded-xl border border-card-border bg-page-bg/60 p-4">
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-extrabold text-ink-primary">
                {computedAvg.toFixed(1)}
              </span>
              <span className="text-sm font-semibold text-ink-secondary">
                / 5.0
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1 text-amber-400">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className="h-4 w-4"
                  fill={i < Math.round(computedAvg) ? "currentColor" : "none"}
                />
              ))}
            </div>
            <p className="mt-1 text-xs text-ink-secondary">
              Based on {totalReviewCount} ratings
            </p>

            <div className="mt-4 space-y-1.5">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = ratingDistribution[star] ?? 0;
                const pct =
                  reviews.length > 0
                    ? Math.round((count / reviews.length) * 100)
                    : 0;
                return (
                  <div
                    key={star}
                    className="flex items-center gap-2 text-xs text-ink-secondary"
                  >
                    <span className="w-6 font-semibold text-ink-primary">
                      {star}★
                    </span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-amber-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-7 text-right">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Review Form & List */}
          <div className="space-y-6">
            {/* Submit Review Form */}
            <form
              onSubmit={handleReviewSubmit}
              className="rounded-xl border border-card-border bg-sky-soft/30 p-4"
            >
              <h3 className="text-sm font-bold text-ink-primary">
                Write a Review
              </h3>
              <div className="mt-2.5 flex items-center gap-1.5">
                <span className="mr-1 text-xs font-semibold text-ink-secondary">
                  Your Rating:
                </span>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    aria-label={`Rate ${star} stars`}
                    className="text-amber-400 transition-transform hover:scale-110"
                  >
                    <Star
                      className="h-5 w-5"
                      fill={star <= reviewRating ? "currentColor" : "none"}
                    />
                  </button>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3">
                <input
                  type="text"
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  placeholder="Review headline (optional)"
                  className="input-field text-xs"
                />
                <textarea
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share your experience with quality, delivery speed, and packaging..."
                  className="input-field text-xs"
                />
              </div>

              <div className="mt-3 flex items-center justify-between gap-2">
                <p className="text-[11px] text-ink-secondary">
                  {user
                    ? `Posting as ${user.email}`
                    : isSupabaseConfigured()
                    ? "Sign in to publish your verified review."
                    : "Preview mode: reviews appear immediately."}
                </p>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="btn-sky px-4 py-2 text-xs"
                >
                  <Send className="h-3.5 w-3.5" />
                  {submittingReview ? "Submitting..." : "Submit Review"}
                </button>
              </div>
            </form>

            {/* Reviews List */}
            {reviews.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {reviews.map((rev) => (
                  <article key={rev.id} className="py-4 first:pt-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center text-amber-400">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className="h-3.5 w-3.5"
                              fill={i < rev.rating ? "currentColor" : "none"}
                            />
                          ))}
                        </span>
                        <span className="text-xs font-bold text-ink-primary">
                          {rev.profile?.full_name || "Verified Shopper"}
                        </span>
                        {rev.is_verified_purchase && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Verified Purchase
                          </span>
                        )}
                      </div>
                      <time className="text-[11px] text-slate-400">
                        {new Date(rev.created_at).toLocaleDateString("en-BD", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </time>
                    </div>
                    {rev.title && (
                      <h4 className="mt-1.5 text-sm font-bold text-ink-primary">
                        {rev.title}
                      </h4>
                    )}
                    {rev.comment && (
                      <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                        {rev.comment}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            ) : (
              <p className="py-4 text-sm text-ink-secondary">
                No reviews yet. Be the first to review this product!
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-4 text-lg font-extrabold text-ink-primary">
            You May Also Like
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {relatedProducts.slice(0, 6).map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
