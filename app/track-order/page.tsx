"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  Loader2,
  MapPin,
  Package,
  PackageSearch,
  Phone,
  Search,
  ShoppingBag,
  Truck,
  XCircle,
} from "lucide-react";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STEPS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  formatBDT,
} from "@/lib/constants";
import type { Order } from "@/types/database";

function formatDateBD(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-BD", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function OrderTrackerCard({ order }: { order: Order }) {
  const isCancelled = order.order_status === "cancelled";
  const currentStepIndex = ORDER_STATUS_STEPS.indexOf(order.order_status);

  return (
    <div className="mandi-card overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-card-border bg-gradient-to-r from-sky-soft/70 to-white px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-base font-extrabold text-ink-primary">
              {order.order_number}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                isCancelled
                  ? "bg-red-100 text-red-700"
                  : order.order_status === "delivered"
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-sky-primary text-white"
              }`}
            >
              {ORDER_STATUS_LABELS[order.order_status]}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Placed on {formatDateBD(order.created_at)}
          </p>
        </div>

        <div className="text-right">
          <p className="text-lg font-extrabold text-sky-dark">
            {formatBDT(order.total_amount)}
          </p>
          <p className="text-xs text-ink-secondary">
            {PAYMENT_METHOD_LABELS[order.payment_method]} •{" "}
            <span
              className={`font-semibold ${
                order.payment_status === "verified"
                  ? "text-emerald-600"
                  : order.payment_status === "failed"
                  ? "text-red-600"
                  : "text-amber-600"
              }`}
            >
              {PAYMENT_STATUS_LABELS[order.payment_status]}
            </span>
          </p>
        </div>
      </div>

      <div className="space-y-6 p-5 sm:p-6">
        {/* Step-by-step Visual Order Tracker */}
        {isCancelled ? (
          <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm font-semibold text-red-700">
            <XCircle className="h-5 w-5 shrink-0" />
            <span>This order has been cancelled. Contact Mandi Store support for assistance.</span>
          </div>
        ) : (
          <div className="py-2">
            <div className="relative flex items-center justify-between">
              {ORDER_STATUS_STEPS.map((step, idx) => {
                const completed = idx <= currentStepIndex;
                const isCurrent = idx === currentStepIndex;
                return (
                  <div
                    key={step}
                    className="relative flex flex-1 flex-col items-center text-center"
                  >
                    {idx > 0 && (
                      <div
                        className={`absolute right-1/2 top-4 h-1 w-full -translate-y-1/2 ${
                          idx <= currentStepIndex ? "bg-sky-primary" : "bg-slate-200"
                        }`}
                      />
                    )}
                    <div
                      className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold transition-all ${
                        completed
                          ? "border-sky-primary bg-sky-primary text-white shadow-sm"
                          : "border-slate-300 bg-white text-slate-400"
                      } ${isCurrent ? "ring-4 ring-sky-soft" : ""}`}
                    >
                      {completed ? <Check className="h-4 w-4" /> : idx + 1}
                    </div>
                    <span
                      className={`mt-2 text-[11px] font-semibold sm:text-xs ${
                        completed ? "text-sky-dark" : "text-slate-400"
                      }`}
                    >
                      {ORDER_STATUS_LABELS[step]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Delivery & Payment Info */}
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-card-border bg-slate-50 p-4 text-xs sm:grid-cols-2">
          <div>
            <p className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-ink-secondary">
              <MapPin className="h-3.5 w-3.5 text-sky-primary" />
              Delivery Address
            </p>
            <p className="mt-1.5 text-sm font-semibold text-ink-primary">
              {order.customer_name}
            </p>
            <p className="text-ink-secondary">{order.customer_phone}</p>
            <p className="mt-1 text-ink-secondary">
              {order.detailed_address}, {order.upazila}, {order.district}, {order.division}
            </p>
          </div>
          <div>
            <p className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-ink-secondary">
              <Truck className="h-3.5 w-3.5 text-sky-primary" />
              Payment &amp; Summary
            </p>
            <div className="mt-1.5 space-y-1 text-ink-secondary">
              <p>
                Method: <strong className="text-ink-primary">{PAYMENT_METHOD_LABELS[order.payment_method]}</strong>
              </p>
              {order.trx_id && (
                <p>
                  TrxID: <span className="font-mono font-bold text-ink-primary">{order.trx_id}</span>{" "}
                  {order.sender_number ? `(${order.sender_number})` : ""}
                </p>
              )}
              <p>
                Subtotal: {formatBDT(order.subtotal)} • Delivery:{" "}
                {order.delivery_fee === 0 ? "FREE" : formatBDT(order.delivery_fee)}
                {order.discount_amount > 0 ? ` • Discount: -${formatBDT(order.discount_amount)}` : ""}
              </p>
            </div>
          </div>
        </div>

        {/* Ordered Items */}
        {order.items && order.items.length > 0 && (
          <div>
            <h3 className="mb-2.5 text-sm font-bold text-ink-primary">
              Ordered Items ({order.items.length})
            </h3>
            <div className="divide-y divide-card-border rounded-xl border border-card-border">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-card-border bg-slate-50">
                      {item.product_image ? (
                        <img
                          src={item.product_image}
                          alt={item.product_name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-300">
                          <ShoppingBag className="h-5 w-5" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink-primary">
                        {item.product_name}
                      </p>
                      <p className="text-xs text-ink-secondary">
                        {formatBDT(item.unit_price)} × {item.quantity}
                      </p>
                    </div>
                  </div>
                  <p className="shrink-0 font-bold text-ink-primary">
                    {formatBDT(item.line_total)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function TrackOrderContent() {
  const searchParams = useSearchParams();
  const initialOrderNo = searchParams.get("order") ?? "";
  const initialPhone = searchParams.get("phone") ?? "";

  const [orderNumber, setOrderNumber] = useState(initialOrderNo);
  const [phone, setPhone] = useState(initialPhone);
  const [searching, setSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);
  const [myRecentOrders, setMyRecentOrders] = useState<Order[]>([]);

  const performTrack = useCallback(async (orderNo: string, phoneNo: string) => {
    setErrorMsg(null);
    setSearching(true);
    try {
      const res = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_number: orderNo, phone: phoneNo }),
      });
      const json = (await res.json()) as { order?: Order; error?: string };
      if (!res.ok || !json.order) {
        setTrackedOrder(null);
        setErrorMsg(json.error || "Order not found. Please check your Order Number and Phone Number.");
        return;
      }
      setTrackedOrder(json.order);
    } catch {
      setErrorMsg("Network error while tracking your order. Please try again.");
    } finally {
      setSearching(false);
    }
  }, []);

  // Auto-run if URL has ?order=...&phone=...
  useEffect(() => {
    if (initialOrderNo && initialPhone) {
      void performTrack(initialOrderNo, initialPhone);
    }
  }, [initialOrderNo, initialPhone, performTrack]);

  // Also load signed-in customer's recent orders for 1-click tracking
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    void supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      const res = await fetch("/api/orders");
      if (res.ok) {
        const json = (await res.json()) as { orders?: Order[] };
        setMyRecentOrders((json.orders ?? []).slice(0, 5));
      }
    });
  }, []);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void performTrack(orderNumber, phone);
  };

  return (
    <div className="mandi-container py-8 sm:py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Hero Search Card */}
        <div className="mandi-card overflow-hidden">
          <div className="bg-gradient-to-r from-sky-primary to-sky-dark px-6 py-6 text-white">
            <div className="mb-2 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
              <PackageSearch className="h-6 w-6 text-white" />
            </div>
            <h1 className="text-xl font-extrabold sm:text-2xl">
              Track Your Mandi Store Order
            </h1>
            <p className="mt-1 text-xs text-sky-100 sm:text-sm">
              Enter your Order Number and Bangladesh mobile number to check live delivery &amp; payment status.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-5 sm:p-6">
            {errorMsg && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="track-order-no"
                  className="mb-1.5 block text-xs font-semibold text-ink-primary"
                >
                  Order Number *
                </label>
                <div className="relative">
                  <Package className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="track-order-no"
                    type="text"
                    required
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. MS-2026-AB12CD"
                    className="input-field pl-10 font-mono uppercase"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="track-phone"
                  className="mb-1.5 block text-xs font-semibold text-ink-primary"
                >
                  Phone Number (BD) *
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="track-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="input-field pl-10"
                  />
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                disabled={searching}
                className="btn-sky w-full py-2.5 sm:w-auto sm:px-7"
              >
                {searching ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Tracking...
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" />
                    Track Order
                  </>
                )}
              </button>

              <Link
                href="/account?tab=orders"
                className="text-xs font-semibold text-sky-primary hover:text-sky-dark hover:underline"
              >
                View all orders in My Account →
              </Link>
            </div>
          </form>
        </div>

        {/* Tracked Order Result */}
        {trackedOrder && <OrderTrackerCard order={trackedOrder} />}

        {/* Signed-in user's quick recent orders */}
        {myRecentOrders.length > 0 && !trackedOrder && (
          <div className="mandi-card p-5">
            <h2 className="mb-3 text-sm font-bold text-ink-primary">
              Your Recent Orders (Click to Track)
            </h2>
            <div className="divide-y divide-card-border">
              {myRecentOrders.map((ord) => (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => {
                    setOrderNumber(ord.order_number);
                    setPhone(ord.customer_phone);
                    setTrackedOrder(ord);
                  }}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:bg-sky-soft/40 px-2 rounded-lg"
                >
                  <div>
                    <p className="font-mono text-sm font-bold text-sky-dark">
                      {ord.order_number}
                    </p>
                    <p className="text-xs text-ink-secondary">
                      {formatDateBD(ord.created_at)} • {ORDER_STATUS_LABELS[ord.order_status]}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-ink-primary">
                    {formatBDT(ord.total_amount)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <StorefrontShell>
      <Suspense
        fallback={
          <div className="mandi-container py-10">
            <div className="mandi-card mx-auto h-72 max-w-3xl animate-pulse" />
          </div>
        }
      >
        <TrackOrderContent />
      </Suspense>
    </StorefrontShell>
  );
}
