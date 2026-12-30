"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Loader2,
  MapPin,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Tag,
  Truck,
  X,
} from "lucide-react";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { useToast } from "@/components/providers/ToastProvider";
import { useCart } from "@/hooks/useCart";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  BANGLADESH_DIVISIONS,
  DEFAULT_STORE_SETTINGS,
  DISTRICTS_BY_DIVISION,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  formatBDT,
  getEffectivePrice,
  parseStoreSettings,
} from "@/lib/constants";
import type {
  Address,
  Coupon,
  Order,
  PaymentMethod,
  Profile,
  StoreSettingsMap,
} from "@/types/database";

const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

interface AppliedCouponState {
  coupon: Coupon;
  discountAmount: number;
}

interface MobileBankingMeta {
  label: string;
  tagline: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
  badgeBg: string;
  ussdCode: string;
  trxPlaceholder: string;
  accountKey: "bkash_number" | "nagad_number" | "rocket_number";
}

const MOBILE_BANKING_META: Record<Exclude<PaymentMethod, "cod">, MobileBankingMeta> = {
  bkash: {
    label: "bKash",
    tagline: "Send Money via bKash App or *247#",
    accentBg: "bg-pink-50/70",
    accentBorder: "border-pink-300",
    accentText: "text-[#E2136E]",
    badgeBg: "bg-[#E2136E] text-white",
    ussdCode: "*247#",
    trxPlaceholder: "e.g. BKS8X92K4L",
    accountKey: "bkash_number",
  },
  nagad: {
    label: "Nagad",
    tagline: "Send Money via Nagad App or *167#",
    accentBg: "bg-orange-50/70",
    accentBorder: "border-orange-300",
    accentText: "text-[#F26522]",
    badgeBg: "bg-[#F26522] text-white",
    ussdCode: "*167#",
    trxPlaceholder: "e.g. NGD7M41P9Q",
    accountKey: "nagad_number",
  },
  rocket: {
    label: "Rocket",
    tagline: "Send Money via Rocket App or *322#",
    accentBg: "bg-purple-50/70",
    accentBorder: "border-purple-300",
    accentText: "text-[#8C3494]",
    badgeBg: "bg-[#8C3494] text-white",
    ussdCode: "*322#",
    trxPlaceholder: "e.g. RKT5T83W2N",
    accountKey: "rocket_number",
  },
};

function normalizePhone(raw: string): string {
  const cleaned = raw.replace(/[\s-]/g, "");
  if (cleaned.startsWith("+880")) return `0${cleaned.slice(4)}`;
  if (cleaned.startsWith("880")) return `0${cleaned.slice(3)}`;
  return cleaned;
}

export default function CheckoutPage() {
  const { items, itemCount, subtotal, loading: cartLoading, clearCart } = useCart();
  const { success, error: showError } = useToast();

  const [settings, setSettings] = useState<StoreSettingsMap>(DEFAULT_STORE_SETTINGS);
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");

  // Delivery Form State
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [division, setDivision] = useState<string>("Dhaka");
  const [district, setDistrict] = useState<string>("Dhaka");
  const [upazila, setUpazila] = useState("");
  const [detailedAddress, setDetailedAddress] = useState("");
  const [notes, setNotes] = useState("");

  // Coupon State
  const [couponInput, setCouponInput] = useState("");
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponState | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Payment State
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");
  const [senderNumber, setSenderNumber] = useState("");
  const [trxId, setTrxId] = useState("");
  const [copiedNumber, setCopiedNumber] = useState(false);

  // Submission & Confirmation State
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const availableDistricts = useMemo(
    () => DISTRICTS_BY_DIVISION[division] ?? ["Dhaka"],
    [division]
  );

  // Load store settings, user profile, and saved addresses
  useEffect(() => {
    let active = true;
    async function initCheckoutData() {
      if (!isSupabaseConfigured()) return;
      try {
        const supabase = createClient();

        const [settingsRes, userRes] = await Promise.all([
          supabase.from("store_settings").select("key, value").eq("is_public", true),
          supabase.auth.getUser(),
        ]);

        if (active && settingsRes.data) {
          setSettings(
            parseStoreSettings(settingsRes.data as Array<{ key: string; value: string }>)
          );
        }

        const user = userRes.data.user;
        if (active && user) {
          if (user.email) {
            setEmail((prev) => prev || user.email || "");
          }

          const [profileRes, addressesRes] = await Promise.all([
            supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
            supabase
              .from("addresses")
              .select("*")
              .eq("user_id", user.id)
              .order("is_default", { ascending: false })
              .order("created_at", { ascending: false }),
          ]);

          if (active && profileRes.data) {
            const prof = profileRes.data as Profile;
            if (prof.full_name) setFullName((prev) => prev || prof.full_name || "");
            if (prof.phone) setPhone((prev) => prev || prof.phone || "");
            if (prof.email) setEmail((prev) => prev || prof.email);
          }

          if (active && addressesRes.data && addressesRes.data.length > 0) {
            const list = addressesRes.data as Address[];
            setSavedAddresses(list);
            const defaultAddr = list.find((a) => a.is_default) ?? list[0];
            if (defaultAddr) {
              setSelectedAddressId(defaultAddr.id);
              setFullName(defaultAddr.full_name);
              setPhone(defaultAddr.phone);
              setDivision(defaultAddr.division);
              setDistrict(defaultAddr.district);
              setUpazila(defaultAddr.upazila);
              setDetailedAddress(defaultAddr.detailed_address);
            }
          }
        }
      } catch {
        // Continue with defaults
      }
    }

    void initCheckoutData();
    return () => {
      active = false;
    };
  }, []);

  const handleSelectSavedAddress = (addr: Address) => {
    setSelectedAddressId(addr.id);
    setFullName(addr.full_name);
    setPhone(addr.phone);
    setDivision(addr.division);
    setDistrict(addr.district);
    setUpazila(addr.upazila);
    setDetailedAddress(addr.detailed_address);
  };

  const handleDivisionChange = (nextDivision: string) => {
    setDivision(nextDivision);
    const nextDistricts = DISTRICTS_BY_DIVISION[nextDivision] ?? [];
    setDistrict(nextDistricts[0] ?? "");
    setSelectedAddressId("");
  };

  // Dynamic Delivery Charge Calculation
  const isInsideDhaka = division === "Dhaka" && district === "Dhaka";
  const baseDeliveryFee = isInsideDhaka
    ? settings.delivery_fee_inside_dhaka
    : settings.delivery_fee_outside_dhaka;
  const qualifiesFreeDelivery = subtotal >= settings.free_delivery_threshold && subtotal > 0;
  const deliveryFee = qualifiesFreeDelivery ? 0 : baseDeliveryFee;

  // Recalculate coupon discount if subtotal changes
  const discountAmount = useMemo(() => {
    if (!appliedCoupon) return 0;
    const c = appliedCoupon.coupon;
    if (subtotal < c.min_order_amount) return 0;
    if (c.discount_type === "percentage") {
      const calc = Math.round((subtotal * c.discount_value) / 100);
      const capped = c.max_discount_amount !== null ? Math.min(calc, c.max_discount_amount) : calc;
      return Math.min(capped, subtotal);
    }
    return Math.min(Math.round(c.discount_value), subtotal);
  }, [appliedCoupon, subtotal]);

  const grandTotal = Math.max(0, subtotal + deliveryFee - discountAmount);

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setCouponFeedback({ type: "error", text: "Please enter a coupon or voucher code." });
      return;
    }

    setApplyingCoupon(true);
    setCouponFeedback(null);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal }),
      });

      const data = (await res.json()) as {
        valid: boolean;
        discount_amount: number;
        coupon: Coupon | null;
        message: string;
      };

      if (data.valid && data.coupon) {
        setAppliedCoupon({ coupon: data.coupon, discountAmount: data.discount_amount });
        setCouponFeedback({ type: "success", text: data.message });
        success("Coupon applied", data.message);
      } else {
        setAppliedCoupon(null);
        setCouponFeedback({ type: "error", text: data.message || "Invalid coupon code." });
      }
    } catch {
      setCouponFeedback({ type: "error", text: "Failed to validate coupon. Please try again." });
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponFeedback(null);
  };

  const handleCopyAccountNumber = async (num: string) => {
    try {
      await navigator.clipboard.writeText(num);
      setCopiedNumber(true);
      success("Number copied", `${num} copied to clipboard.`);
      setTimeout(() => setCopiedNumber(false), 2200);
    } catch {
      showError("Copy failed", "Please copy the number manually.");
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    if (items.length === 0) {
      setFormError("Your cart is empty.");
      return;
    }

    const cleanedPhone = normalizePhone(phone.trim());
    if (!fullName.trim() || fullName.trim().length < 2) {
      setFormError("Please enter your full name.");
      return;
    }
    if (!BD_PHONE_REGEX.test(cleanedPhone)) {
      setFormError("Please enter a valid 11-digit Bangladesh mobile number (01XXXXXXXXX).");
      return;
    }
    if (!division || !district || !upazila.trim() || !detailedAddress.trim()) {
      setFormError("Please complete all required delivery address fields.");
      return;
    }

    const isMobileBanking = paymentMethod !== "cod";
    const cleanedSender = normalizePhone(senderNumber.trim());
    const cleanedTrx = trxId.trim().toUpperCase();

    if (isMobileBanking) {
      if (!BD_PHONE_REGEX.test(cleanedSender)) {
        setFormError(
          `Please enter the valid 11-digit ${PAYMENT_METHOD_LABELS[paymentMethod]} sender number (01XXXXXXXXX).`
        );
        return;
      }
      if (cleanedTrx.length < 4) {
        setFormError(
          `Please enter the ${PAYMENT_METHOD_LABELS[paymentMethod]} Transaction ID (TrxID).`
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        customer_name: fullName.trim(),
        customer_phone: cleanedPhone,
        customer_email: email.trim() || null,
        division,
        district,
        upazila: upazila.trim(),
        detailed_address: detailedAddress.trim(),
        notes: notes.trim() || null,
        payment_method: paymentMethod,
        sender_number: isMobileBanking ? cleanedSender : null,
        trx_id: isMobileBanking ? cleanedTrx : null,
        coupon_code: appliedCoupon ? appliedCoupon.coupon.code : null,
        items: items.map((item) => ({
          product_id: item.product_id,
          product_name: item.product?.name ?? "Product",
          product_image: item.product?.images?.[0] ?? null,
          unit_price: item.product
            ? getEffectivePrice(item.product.price, item.product.discount_price)
            : 0,
          quantity: item.quantity,
          selected_variants: item.selected_variants ?? {},
        })),
      };

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { order?: Order; error?: string };

      if (!res.ok || !data.order) {
        const message = data.error ?? "Failed to place order. Please try again.";
        setFormError(message);
        showError("Order failed", message);
        return;
      }

      await clearCart();
      setConfirmedOrder(data.order);
      success("Order placed!", `Order #${data.order.order_number} confirmed.`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      const msg = "Network error while placing order. Please try again.";
      setFormError(msg);
      showError("Order failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Order Confirmation View
  if (confirmedOrder) {
    return (
      <StorefrontShell>
        <div className="mandi-container py-10">
          <div className="mandi-card mx-auto max-w-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-sky-primary to-sky-dark px-6 py-8 text-center text-white">
              <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
                <CheckCircle2 className="h-10 w-10 text-white" />
              </div>
              <h1 className="text-2xl font-bold">Thank You for Your Order!</h1>
              <p className="mt-1 text-sm text-sky-100">
                Your order has been received and is being processed by Mandi Store Bangladesh.
              </p>
              <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-sm font-bold text-sky-dark shadow-sm">
                <span>Order Number:</span>
                <span className="font-mono tracking-wider">{confirmedOrder.order_number}</span>
              </div>
            </div>

            <div className="space-y-6 p-6">
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-card-border bg-slate-50 p-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                    Delivery Address
                  </p>
                  <p className="mt-1 font-semibold text-ink-primary">
                    {confirmedOrder.customer_name}
                  </p>
                  <p className="text-ink-secondary">{confirmedOrder.customer_phone}</p>
                  <p className="mt-1 text-xs text-ink-secondary">
                    {confirmedOrder.detailed_address}, {confirmedOrder.upazila},{" "}
                    {confirmedOrder.district}, {confirmedOrder.division}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                    Payment Details
                  </p>
                  <p className="mt-1 font-semibold text-ink-primary">
                    {PAYMENT_METHOD_LABELS[confirmedOrder.payment_method]}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    Status:{" "}
                    <span className="font-semibold text-sky-dark">
                      {PAYMENT_STATUS_LABELS[confirmedOrder.payment_status]}
                    </span>
                  </p>
                  {confirmedOrder.trx_id && (
                    <p className="mt-1 text-xs text-ink-secondary">
                      TrxID:{" "}
                      <span className="font-mono font-semibold text-ink-primary">
                        {confirmedOrder.trx_id}
                      </span>
                    </p>
                  )}
                </div>
              </div>

              {/* Ordered Items */}
              {confirmedOrder.items && confirmedOrder.items.length > 0 && (
                <div>
                  <h2 className="mb-2.5 text-sm font-bold text-ink-primary">Order Items</h2>
                  <div className="divide-y divide-card-border rounded-xl border border-card-border">
                    {confirmedOrder.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink-primary">
                            {item.product_name}
                          </p>
                          <p className="text-xs text-ink-secondary">
                            {formatBDT(item.unit_price)} × {item.quantity}
                          </p>
                        </div>
                        <p className="shrink-0 font-semibold text-ink-primary">
                          {formatBDT(item.line_total)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Totals */}
              <div className="space-y-2 border-t border-card-border pt-4 text-sm">
                <div className="flex justify-between text-ink-secondary">
                  <span>Subtotal</span>
                  <span>{formatBDT(confirmedOrder.subtotal)}</span>
                </div>
                <div className="flex justify-between text-ink-secondary">
                  <span>Delivery Charge</span>
                  <span>
                    {confirmedOrder.delivery_fee === 0
                      ? "FREE"
                      : formatBDT(confirmedOrder.delivery_fee)}
                  </span>
                </div>
                {confirmedOrder.discount_amount > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>
                      Discount{" "}
                      {confirmedOrder.coupon_code ? `(${confirmedOrder.coupon_code})` : ""}
                    </span>
                    <span>-{formatBDT(confirmedOrder.discount_amount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-card-border pt-2.5 text-base font-bold text-ink-primary">
                  <span>Total Payable</span>
                  <span className="text-sky-dark">{formatBDT(confirmedOrder.total_amount)}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link
                  href={`/track-order?order=${encodeURIComponent(
                    confirmedOrder.order_number
                  )}&phone=${encodeURIComponent(confirmedOrder.customer_phone)}`}
                  className="btn-sky px-6 py-3"
                >
                  <PackageCheck className="h-4 w-4" />
                  Track My Order
                </Link>
                <Link href="/products" className="btn-sky-outline px-6 py-3">
                  Continue Shopping
                </Link>
              </div>
            </div>
          </div>
        </div>
      </StorefrontShell>
    );
  }

  return (
    <StorefrontShell>
      <div className="mandi-container py-6 sm:py-8">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/cart"
              className="mb-1 inline-flex items-center gap-1 text-xs font-medium text-sky-primary hover:text-sky-dark"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Cart
            </Link>
            <h1 className="text-2xl font-bold text-ink-primary">Checkout</h1>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-sky-soft/70 px-3 py-1.5 text-xs font-semibold text-sky-dark">
            <ShieldCheck className="h-4 w-4" />
            Secure Bangladesh Checkout
          </div>
        </div>

        {cartLoading ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="mandi-card h-96 animate-pulse lg:col-span-7" />
            <div className="mandi-card h-96 animate-pulse lg:col-span-5" />
          </div>
        ) : items.length === 0 ? (
          <div className="mandi-card mx-auto max-w-lg px-6 py-12 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-sky-soft text-sky-primary">
              <ShoppingBag className="h-8 w-8" />
            </div>
            <h2 className="text-lg font-bold text-ink-primary">Your cart is empty</h2>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Add products to your cart before proceeding to checkout.
            </p>
            <Link href="/products" className="btn-sky mt-5 px-6 py-2.5">
              Browse Products
            </Link>
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left 7 Cols: Delivery Address + Payment Method */}
            <div className="space-y-6 lg:col-span-7">
              {formError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                  {formError}
                </div>
              )}

              {/* Saved Addresses Picker (Logged-in Users) */}
              {savedAddresses.length > 0 && (
                <div className="mandi-card p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="flex items-center gap-2 text-sm font-bold text-ink-primary">
                      <MapPin className="h-4 w-4 text-sky-primary" />
                      Select a Saved Delivery Address
                    </h2>
                    <Link
                      href="/account?tab=addresses"
                      className="text-xs font-semibold text-sky-primary hover:underline"
                    >
                      Manage Addresses
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {savedAddresses.map((addr) => {
                      const active = selectedAddressId === addr.id;
                      return (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => handleSelectSavedAddress(addr)}
                          className={`rounded-xl border p-3.5 text-left transition-all ${
                            active
                              ? "border-sky-primary bg-sky-soft/40 ring-2 ring-sky-primary/20"
                              : "border-card-border bg-white hover:border-sky-300"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-ink-primary">
                              {addr.label}
                            </span>
                            {addr.is_default && (
                              <span className="text-[11px] font-semibold text-sky-dark">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 text-sm font-semibold text-ink-primary">
                            {addr.full_name}
                          </p>
                          <p className="text-xs text-ink-secondary">{addr.phone}</p>
                          <p className="mt-1 line-clamp-2 text-xs text-ink-secondary">
                            {addr.detailed_address}, {addr.upazila}, {addr.district},{" "}
                            {addr.division}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Delivery Details Form */}
              <div className="mandi-card p-5 sm:p-6">
                <h2 className="mb-4 flex items-center gap-2 border-b border-card-border pb-3 text-base font-bold text-ink-primary">
                  <Truck className="h-5 w-5 text-sky-primary" />
                  1. Delivery Information (Bangladesh)
                </h2>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="checkout-name"
                      className="mb-1.5 block text-xs font-semibold text-ink-primary"
                    >
                      Full Name *
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Tanvir Ahmed"
                      className="input-field"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-phone"
                      className="mb-1.5 block text-xs font-semibold text-ink-primary"
                    >
                      Phone Number (BD) *
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="input-field"
                    />
                    <p className="mt-1 text-[11px] text-ink-secondary">
                      11-digit mobile number (e.g. 01712345678)
                    </p>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="checkout-email"
                      className="mb-1.5 block text-xs font-semibold text-ink-primary"
                    >
                      Email Address (Optional)
                    </label>
                    <input
                      id="checkout-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="input-field"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-division"
                      className="mb-1.5 block text-xs font-semibold text-ink-primary"
                    >
                      Division *
                    </label>
                    <select
                      id="checkout-division"
                      required
                      value={division}
                      onChange={(e) => handleDivisionChange(e.target.value)}
                      className="input-field"
                    >
                      {BANGLADESH_DIVISIONS.map((div) => (
                        <option key={div} value={div}>
                          {div}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-district"
                      className="mb-1.5 block text-xs font-semibold text-ink-primary"
                    >
                      District *
                    </label>
                    <select
                      id="checkout-district"
                      required
                      value={district}
                      onChange={(e) => {
                        setDistrict(e.target.value);
                        setSelectedAddressId("");
                      }}
                      className="input-field"
                    >
                      {availableDistricts.map((dist) => (
                        <option key={dist} value={dist}>
                          {dist}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="checkout-upazila"
                      className="mb-1.5 block text-xs font-semibold text-ink-primary"
                    >
                      Area / Upazila / Thana *
                    </label>
                    <input
                      id="checkout-upazila"
                      type="text"
                      required
                      value={upazila}
                      onChange={(e) => setUpazila(e.target.value)}
                      placeholder="e.g. Banani, Dhanmondi, Uttara Sector 7, Savar"
                      className="input-field"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="checkout-address"
                      className="mb-1.5 block text-xs font-semibold text-ink-primary"
                    >
                      Detailed Address *
                    </label>
                    <textarea
                      id="checkout-address"
                      rows={2}
                      required
                      value={detailedAddress}
                      onChange={(e) => setDetailedAddress(e.target.value)}
                      placeholder="House No., Road No., Block/Sector, Flat, Nearby Landmark"
                      className="input-field resize-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="checkout-notes"
                      className="mb-1.5 block text-xs font-semibold text-ink-primary"
                    >
                      Order Notes (Optional)
                    </label>
                    <input
                      id="checkout-notes"
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Delivery instructions, preferred time, call before arrival..."
                      className="input-field"
                    />
                  </div>
                </div>
              </div>

              {/* Payment Method Selection */}
              <div className="mandi-card p-5 sm:p-6">
                <h2 className="mb-4 flex items-center gap-2 border-b border-card-border pb-3 text-base font-bold text-ink-primary">
                  <CreditCard className="h-5 w-5 text-sky-primary" />
                  2. Payment Method
                </h2>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {/* COD */}
                  <label
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-all ${
                      paymentMethod === "cod"
                        ? "border-sky-primary bg-sky-soft/40 ring-2 ring-sky-primary/20"
                        : "border-card-border bg-white hover:border-sky-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value="cod"
                      checked={paymentMethod === "cod"}
                      onChange={() => setPaymentMethod("cod")}
                      className="mt-1 h-4 w-4 accent-sky-primary"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Banknote className="h-4 w-4 text-emerald-600" />
                        <span className="text-sm font-bold text-ink-primary">
                          Cash on Delivery
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        Pay cash in BDT when you receive your parcel.
                      </p>
                    </div>
                  </label>

                  {/* Mobile Banking: bKash, Nagad, Rocket */}
                  {(["bkash", "nagad", "rocket"] as const).map((method) => {
                    const meta = MOBILE_BANKING_META[method];
                    const selected = paymentMethod === method;
                    return (
                      <label
                        key={method}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-all ${
                          selected
                            ? `${meta.accentBorder} ${meta.accentBg} ring-2 ring-sky-primary/15`
                            : "border-card-border bg-white hover:border-sky-300"
                        }`}
                      >
                        <input
                          type="radio"
                          name="payment_method"
                          value={method}
                          checked={selected}
                          onChange={() => setPaymentMethod(method)}
                          className="mt-1 h-4 w-4 accent-sky-primary"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded px-2 py-0.5 text-xs font-bold ${meta.badgeBg}`}
                            >
                              {meta.label}
                            </span>
                            <Smartphone className={`h-3.5 w-3.5 ${meta.accentText}`} />
                          </div>
                          <p className="mt-1 text-xs text-ink-secondary">{meta.tagline}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>

                {/* Mobile Banking Send-Money Instructions & TrxID Form */}
                {paymentMethod !== "cod" && (() => {
                  const meta = MOBILE_BANKING_META[paymentMethod];
                  const merchantNumber = settings[meta.accountKey];
                  return (
                    <div
                      className={`mt-4 rounded-xl border p-4 sm:p-5 ${meta.accentBorder} ${meta.accentBg}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className={`text-sm font-bold ${meta.accentText}`}>
                            {meta.label} Send Money Instructions
                          </p>
                          <p className="mt-0.5 text-xs text-ink-secondary">
                            Send exactly{" "}
                            <strong className="text-ink-primary">{formatBDT(grandTotal)}</strong>{" "}
                            to our {meta.label} number below, then enter your Sender Number &amp;
                            TrxID.
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${meta.badgeBg}`}
                        >
                          Dial {meta.ussdCode} or App
                        </span>
                      </div>

                      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/80 bg-white px-4 py-3 shadow-sm">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-secondary">
                            {meta.label} Merchant / Personal Number
                          </p>
                          <p className="font-mono text-lg font-bold tracking-wide text-ink-primary">
                            {merchantNumber}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyAccountNumber(merchantNumber)}
                          className="btn-sky-outline px-3 py-1.5 text-xs"
                        >
                          {copiedNumber ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Copy Number
                            </>
                          )}
                        </button>
                      </div>

                      <ol className="mt-3 list-inside list-decimal space-y-1 text-xs text-ink-secondary">
                        <li>
                          Open your <strong>{meta.label}</strong> app or dial{" "}
                          <strong>{meta.ussdCode}</strong> and choose{" "}
                          <strong>Send Money</strong>.
                        </li>
                        <li>
                          Enter recipient number <strong>{merchantNumber}</strong> and amount{" "}
                          <strong>{formatBDT(grandTotal)}</strong>.
                        </li>
                        <li>
                          Complete the transfer and paste your <strong>Sender Number</strong> and{" "}
                          <strong>Transaction ID (TrxID)</strong> below.
                        </li>
                      </ol>

                      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="sender-number"
                            className="mb-1 block text-xs font-semibold text-ink-primary"
                          >
                            {meta.label} Sender Number *
                          </label>
                          <input
                            id="sender-number"
                            type="tel"
                            required
                            value={senderNumber}
                            onChange={(e) => setSenderNumber(e.target.value)}
                            placeholder="01XXXXXXXXX"
                            className="input-field bg-white"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="trx-id"
                            className="mb-1 block text-xs font-semibold text-ink-primary"
                          >
                            Transaction ID (TrxID) *
                          </label>
                          <input
                            id="trx-id"
                            type="text"
                            required
                            value={trxId}
                            onChange={(e) => setTrxId(e.target.value.toUpperCase())}
                            placeholder={meta.trxPlaceholder}
                            className="input-field bg-white font-mono uppercase"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Right 5 Cols: Order Summary & Coupon */}
            <div className="lg:col-span-5">
              <div className="mandi-card sticky top-24 p-5 sm:p-6">
                <h2 className="border-b border-card-border pb-3 text-base font-bold text-ink-primary">
                  Order Summary ({itemCount} {itemCount === 1 ? "item" : "items"})
                </h2>

                {/* Compact Items List */}
                <div className="mt-4 max-h-72 divide-y divide-card-border overflow-y-auto pr-1">
                  {items.map((item) => {
                    const prod = item.product;
                    if (!prod) return null;
                    const unitPrice = getEffectivePrice(prod.price, prod.discount_price);
                    const lineTotal = unitPrice * item.quantity;
                    const variantEntries = Object.entries(item.selected_variants ?? {});
                    return (
                      <div key={item.id} className="flex items-start gap-3 py-3 first:pt-0">
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-card-border bg-slate-50">
                          {prod.images?.[0] ? (
                            <img
                              src={prod.images[0]}
                              alt={prod.name}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-slate-300">
                              <ShoppingBag className="h-5 w-5" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 text-xs font-semibold text-ink-primary">
                            {prod.name}
                          </p>
                          {variantEntries.length > 0 && (
                            <p className="mt-0.5 text-[11px] text-ink-secondary">
                              {variantEntries.map(([k, v]) => `${k}: ${v}`).join(" · ")}
                            </p>
                          )}
                          <p className="mt-0.5 text-xs text-ink-secondary">
                            {formatBDT(unitPrice)} × {item.quantity}
                          </p>
                        </div>
                        <p className="shrink-0 text-xs font-bold text-ink-primary">
                          {formatBDT(lineTotal)}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Coupon / Voucher Code */}
                <div className="mt-4 border-t border-card-border pt-4">
                  <label
                    htmlFor="coupon-code"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink-primary"
                  >
                    <Tag className="h-3.5 w-3.5 text-sky-primary" />
                    Have a Coupon / Voucher?
                  </label>

                  {appliedCoupon ? (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs">
                      <div className="flex items-center gap-2 font-semibold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>
                          {appliedCoupon.coupon.code} (-{formatBDT(discountAmount)})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-emerald-700 hover:bg-emerald-100"
                      >
                        <X className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        id="coupon-code"
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="Enter voucher code"
                        className="input-field flex-1 font-mono text-xs uppercase"
                      />
                      <button
                        type="button"
                        disabled={applyingCoupon}
                        onClick={handleApplyCoupon}
                        className="btn-sky-outline shrink-0 px-4 py-2 text-xs"
                      >
                        {applyingCoupon ? "Checking..." : "Apply"}
                      </button>
                    </div>
                  )}

                  {couponFeedback && !appliedCoupon && (
                    <p
                      className={`mt-1.5 text-xs ${
                        couponFeedback.type === "error" ? "text-red-600" : "text-emerald-600"
                      }`}
                    >
                      {couponFeedback.text}
                    </p>
                  )}
                </div>

                {/* Price Breakdown */}
                <div className="mt-4 space-y-2.5 border-t border-card-border pt-4 text-sm">
                  <div className="flex items-center justify-between text-ink-secondary">
                    <span>Subtotal</span>
                    <span className="font-semibold text-ink-primary">{formatBDT(subtotal)}</span>
                  </div>

                  <div className="flex items-center justify-between text-ink-secondary">
                    <span>
                      Delivery ({isInsideDhaka ? "Inside Dhaka" : "Outside Dhaka"})
                    </span>
                    {qualifiesFreeDelivery ? (
                      <span className="font-semibold text-emerald-600">FREE</span>
                    ) : (
                      <span className="font-semibold text-ink-primary">
                        {formatBDT(deliveryFee)}
                      </span>
                    )}
                  </div>

                  {discountAmount > 0 && (
                    <div className="flex items-center justify-between text-emerald-600">
                      <span>Voucher Discount</span>
                      <span className="font-semibold">-{formatBDT(discountAmount)}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-card-border pt-3 text-base font-bold text-ink-primary">
                    <span>Total Payable</span>
                    <span className="text-xl text-sky-dark">{formatBDT(grandTotal)}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-sky mt-5 w-full py-3.5 text-base"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Placing Order...
                    </>
                  ) : (
                    <>
                      Confirm Order · {formatBDT(grandTotal)}
                    </>
                  )}
                </button>

                <p className="mt-3 text-center text-[11px] text-ink-secondary">
                  By placing your order, you agree to Mandi Store&apos;s delivery and return
                  policies across Bangladesh.
                </p>
              </div>
            </div>
          </form>
        )}
      </div>
    </StorefrontShell>
  );
}
