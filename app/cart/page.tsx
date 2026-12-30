"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  Truck,
} from "lucide-react";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { useToast } from "@/components/providers/ToastProvider";
import { useCart } from "@/hooks/useCart";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  DEFAULT_STORE_SETTINGS,
  formatBDT,
  getEffectivePrice,
  parseStoreSettings,
} from "@/lib/constants";
import type { StoreSettingsMap } from "@/types/database";

export default function CartPage() {
  const { items, itemCount, subtotal, loading, updateQuantity, removeItem, clearCart } =
    useCart();
  const { success, info } = useToast();
  const [settings, setSettings] = useState<StoreSettingsMap>(DEFAULT_STORE_SETTINGS);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadSettings() {
      if (!isSupabaseConfigured()) return;
      try {
        const supabase = createClient();
        const { data } = await supabase
          .from("store_settings")
          .select("key, value")
          .eq("is_public", true);
        if (active && data) {
          setSettings(parseStoreSettings(data as Array<{ key: string; value: string }>));
        }
      } catch {
        // Use default settings
      }
    }
    void loadSettings();
    return () => {
      active = false;
    };
  }, []);

  const threshold = settings.free_delivery_threshold;
  const remainingForFreeDelivery = Math.max(0, threshold - subtotal);
  const progressPercent = threshold > 0 ? Math.min(100, Math.round((subtotal / threshold) * 100)) : 100;
  const qualifiesFreeDelivery = subtotal >= threshold && subtotal > 0;
  const estimatedShipping = qualifiesFreeDelivery ? 0 : settings.delivery_fee_inside_dhaka;
  const estimatedTotal = subtotal + (items.length > 0 ? estimatedShipping : 0);

  const handleQtyChange = async (itemId: string, nextQty: number) => {
    setBusyId(itemId);
    try {
      await updateQuantity(itemId, nextQty);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (itemId: string, productName: string) => {
    setBusyId(itemId);
    try {
      await removeItem(itemId);
      info("Item removed", `${productName} was removed from your cart.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleClear = async () => {
    await clearCart();
    success("Cart cleared", "All items have been removed from your shopping cart.");
  };

  return (
    <StorefrontShell>
      <div className="mandi-container py-6 sm:py-8">
        {/* Breadcrumb & Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <nav className="mb-1 flex items-center gap-2 text-xs text-ink-secondary">
              <Link href="/" className="hover:text-sky-primary">
                Home
              </Link>
              <span>/</span>
              <span className="font-medium text-ink-primary">Shopping Cart</span>
            </nav>
            <h1 className="flex items-center gap-2.5 text-2xl font-bold text-ink-primary">
              <ShoppingCart className="h-6 w-6 text-sky-primary" />
              Shopping Cart
              {itemCount > 0 && (
                <span className="rounded-full bg-sky-soft px-2.5 py-0.5 text-sm font-semibold text-sky-dark">
                  {itemCount} {itemCount === 1 ? "item" : "items"}
                </span>
              )}
            </h1>
          </div>

          {items.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 rounded-lg border border-card-border bg-white px-3 py-2 text-xs font-medium text-ink-secondary transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Cart
            </button>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="mandi-card flex animate-pulse items-center gap-4 p-4"
                >
                  <div className="h-24 w-24 rounded-lg bg-slate-200" />
                  <div className="flex-1 space-y-2.5">
                    <div className="h-4 w-2/3 rounded bg-slate-200" />
                    <div className="h-3 w-1/3 rounded bg-slate-200" />
                    <div className="h-5 w-1/4 rounded bg-slate-200" />
                  </div>
                </div>
              ))}
            </div>
            <div className="mandi-card h-64 animate-pulse p-5" />
          </div>
        ) : items.length === 0 ? (
          /* Clean Sky Blue Empty State */
          <div className="mandi-card mx-auto max-w-xl px-6 py-14 text-center">
            <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-sky-soft text-sky-primary">
              <ShoppingBag className="h-10 w-10" />
            </div>
            <h2 className="text-xl font-bold text-ink-primary">Your Mandi Store cart is empty</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-secondary">
              Explore flash deals, electronics, fashion, groceries, and home essentials with fast
              nationwide delivery across Bangladesh.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link href="/products" className="btn-sky px-6 py-3">
                Continue Shopping
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/" className="btn-sky-outline px-6 py-3">
                Back to Home
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Left Column: Free Delivery Bar + Cart Items */}
            <div className="space-y-4 lg:col-span-2">
              {/* Free Delivery Progress Bar */}
              <div className="mandi-card overflow-hidden p-4">
                <div className="mb-2 flex items-center justify-between gap-2 text-sm">
                  <div className="flex items-center gap-2 font-medium text-ink-primary">
                    <Truck
                      className={`h-4 w-4 shrink-0 ${
                        qualifiesFreeDelivery ? "text-emerald-600" : "text-sky-primary"
                      }`}
                    />
                    {qualifiesFreeDelivery ? (
                      <span className="text-emerald-700">
                        Congratulations! You&apos;ve unlocked <strong>FREE Delivery</strong> across
                        Bangladesh!
                      </span>
                    ) : (
                      <span>
                        Add{" "}
                        <strong className="text-sky-dark">
                          {formatBDT(remainingForFreeDelivery)}
                        </strong>{" "}
                        more to unlock <strong>FREE Delivery</strong> (orders {formatBDT(threshold)}
                        +)
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-ink-secondary">
                    {progressPercent}%
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      qualifiesFreeDelivery ? "bg-emerald-500" : "bg-sky-primary"
                    }`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {/* Cart Item Rows */}
              <div className="mandi-card divide-y divide-card-border overflow-hidden">
                <div className="hidden grid-cols-12 bg-slate-50 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-ink-secondary sm:grid">
                  <div className="col-span-6">Product</div>
                  <div className="col-span-2 text-center">Unit Price</div>
                  <div className="col-span-2 text-center">Quantity</div>
                  <div className="col-span-2 text-right">Total</div>
                </div>

                {items.map((item) => {
                  const product = item.product;
                  if (!product) return null;
                  const unitPrice = getEffectivePrice(product.price, product.discount_price);
                  const hasDiscount =
                    product.discount_price !== null &&
                    product.discount_price > 0 &&
                    product.discount_price < product.price;
                  const lineTotal = unitPrice * item.quantity;
                  const variantEntries = Object.entries(item.selected_variants ?? {});
                  const imageUrl = product.images?.[0] ?? "";
                  const isBusy = busyId === item.id;

                  return (
                    <div
                      key={item.id}
                      className="grid grid-cols-1 items-center gap-4 p-4 sm:grid-cols-12 sm:px-5"
                    >
                      {/* Product Info */}
                      <div className="flex items-start gap-3.5 sm:col-span-6">
                        <Link
                          href={`/products/${product.slug}`}
                          className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-card-border bg-slate-50 sm:h-24 sm:w-24"
                        >
                          {imageUrl ? (
                            <img
                              src={imageUrl}
                              alt={product.name}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-slate-300">
                              <ShoppingBag className="h-8 w-8" />
                            </div>
                          )}
                        </Link>
                        <div className="min-w-0 flex-1">
                          {product.brand && (
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-sky-dark">
                              {product.brand}
                            </p>
                          )}
                          <Link
                            href={`/products/${product.slug}`}
                            className="line-clamp-2 text-sm font-semibold text-ink-primary transition-colors hover:text-sky-primary"
                          >
                            {product.name}
                          </Link>

                          {variantEntries.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {variantEntries.map(([k, v]) => (
                                <span
                                  key={k}
                                  className="rounded-md bg-sky-soft/70 px-2 py-0.5 text-[11px] font-medium text-sky-dark"
                                >
                                  {k}: {v}
                                </span>
                              ))}
                            </div>
                          )}

                          {product.stock > 0 && product.stock <= 5 && (
                            <p className="mt-1 text-xs font-medium text-flash-accent">
                              Only {product.stock} left in stock
                            </p>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRemove(item.id, product.name)}
                            className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-slate-400 transition-colors hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        </div>
                      </div>

                      {/* Unit Price */}
                      <div className="flex items-center justify-between sm:col-span-2 sm:flex-col sm:justify-center">
                        <span className="text-xs text-ink-secondary sm:hidden">Unit Price</span>
                        <div className="text-right sm:text-center">
                          <p className="text-sm font-semibold text-ink-primary">
                            {formatBDT(unitPrice)}
                          </p>
                          {hasDiscount && (
                            <p className="text-xs text-slate-400 line-through">
                              {formatBDT(product.price)}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Quantity Stepper */}
                      <div className="flex items-center justify-between sm:col-span-2 sm:justify-center">
                        <span className="text-xs text-ink-secondary sm:hidden">Quantity</span>
                        <div className="inline-flex items-center rounded-lg border border-card-border bg-white">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleQtyChange(item.id, item.quantity - 1)}
                            className="flex h-8 w-8 items-center justify-center text-ink-secondary transition-colors hover:bg-sky-soft hover:text-sky-dark disabled:opacity-50"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-[2.25rem] text-center text-sm font-semibold text-ink-primary">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={
                              isBusy || (product.stock > 0 && item.quantity >= product.stock)
                            }
                            onClick={() => handleQtyChange(item.id, item.quantity + 1)}
                            className="flex h-8 w-8 items-center justify-center text-ink-secondary transition-colors hover:bg-sky-soft hover:text-sky-dark disabled:opacity-50"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Line Total */}
                      <div className="flex items-center justify-between sm:col-span-2 sm:justify-end">
                        <span className="text-xs text-ink-secondary sm:hidden">Line Total</span>
                        <p className="text-base font-bold text-sky-dark">{formatBDT(lineTotal)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Column: Order Summary Sidebar */}
            <div className="lg:col-span-1">
              <div className="mandi-card sticky top-24 p-5">
                <h2 className="border-b border-card-border pb-3 text-base font-bold text-ink-primary">
                  Order Summary
                </h2>

                <div className="mt-4 space-y-3 text-sm">
                  <div className="flex items-center justify-between text-ink-secondary">
                    <span>Subtotal ({itemCount} items)</span>
                    <span className="font-semibold text-ink-primary">{formatBDT(subtotal)}</span>
                  </div>

                  <div className="flex items-center justify-between text-ink-secondary">
                    <span>Estimated Delivery</span>
                    {qualifiesFreeDelivery ? (
                      <span className="font-semibold text-emerald-600">FREE</span>
                    ) : (
                      <span className="font-medium text-ink-primary">
                        From {formatBDT(settings.delivery_fee_inside_dhaka)}
                      </span>
                    )}
                  </div>

                  <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-ink-secondary">
                    Inside Dhaka: {formatBDT(settings.delivery_fee_inside_dhaka)} · Outside Dhaka:{" "}
                    {formatBDT(settings.delivery_fee_outside_dhaka)} · Free on{" "}
                    {formatBDT(settings.free_delivery_threshold)}+
                  </p>

                  <div className="flex items-center justify-between border-t border-card-border pt-3 text-base font-bold text-ink-primary">
                    <span>Estimated Total</span>
                    <span className="text-lg text-sky-dark">{formatBDT(estimatedTotal)}</span>
                  </div>
                </div>

                <Link href="/checkout" className="btn-sky mt-5 w-full py-3 text-base">
                  Proceed to Checkout
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <Link
                  href="/products"
                  className="btn-sky-outline mt-2.5 w-full py-2.5 text-sm"
                >
                  Continue Shopping
                </Link>

                {/* Payment Trust Strip */}
                <div className="mt-5 border-t border-card-border pt-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-ink-secondary">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-sky-primary" />
                    <span>100% Authentic Products &amp; Secure BD Checkout</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-ink-primary">
                      Cash on Delivery
                    </span>
                    <span className="rounded border border-pink-200 bg-pink-50 px-2 py-0.5 text-[11px] font-semibold text-pink-700">
                      bKash
                    </span>
                    <span className="rounded border border-orange-200 bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-700">
                      Nagad
                    </span>
                    <span className="rounded border border-purple-200 bg-purple-50 px-2 py-0.5 text-[11px] font-semibold text-purple-700">
                      Rocket
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </StorefrontShell>
  );
}
