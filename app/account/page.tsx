"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Heart,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  Package,
  Plus,
  Shield,
  ShoppingCart,
  Star,
  Trash2,
  User,
  XCircle,
} from "lucide-react";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { useToast } from "@/components/providers/ToastProvider";
import { useCart } from "@/hooks/useCart";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  BANGLADESH_DIVISIONS,
  DISTRICTS_BY_DIVISION,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STEPS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  formatBDT,
  getEffectivePrice,
  isAdminRole,
} from "@/lib/constants";
import type { Address, Order, Profile, WishlistItem } from "@/types/database";

type AccountTab = "orders" | "profile" | "addresses" | "wishlist";

const VALID_TABS: AccountTab[] = ["orders", "profile", "addresses", "wishlist"];
const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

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

function AccountPortalContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { addItem } = useCart();
  const { success, error: showError, info } = useToast();

  const rawTab = searchParams.get("tab") ?? "orders";
  const activeTab: AccountTab = VALID_TABS.includes(rawTab as AccountTab)
    ? (rawTab as AccountTab)
    : "orders";

  const [authLoading, setAuthLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string>("");
  const [profile, setProfile] = useState<Profile | null>(null);

  // Orders state
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [expandedOrders, setExpandedOrders] = useState<Record<string, boolean>>({});

  // Profile form state
  const [profileName, setProfileName] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Addresses state
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addrLabel, setAddrLabel] = useState("Home");
  const [addrName, setAddrName] = useState("");
  const [addrPhone, setAddrPhone] = useState("");
  const [addrDivision, setAddrDivision] = useState<string>("Dhaka");
  const [addrDistrict, setAddrDistrict] = useState<string>("Dhaka");
  const [addrUpazila, setAddrUpazila] = useState("");
  const [addrDetailed, setAddrDetailed] = useState("");
  const [addrDefault, setAddrDefault] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);

  // Wishlist state
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);

  const setTab = (tab: AccountTab) => {
    router.replace(`/account?tab=${tab}`, { scroll: false });
  };

  const loadAccountData = useCallback(async (uid: string, email: string) => {
    const supabase = createClient();
    setOrdersLoading(true);
    try {
      const [profileRes, ordersRes, addressesRes, wishlistRes] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
        fetch("/api/orders").then((r) => (r.ok ? r.json() : { orders: [] })),
        supabase
          .from("addresses")
          .select("*")
          .eq("user_id", uid)
          .order("is_default", { ascending: false })
          .order("created_at", { ascending: false }),
        supabase
          .from("wishlist")
          .select("*, product:products(*)")
          .eq("user_id", uid)
          .order("created_at", { ascending: false }),
      ]);

      if (profileRes.data) {
        const prof = profileRes.data as Profile;
        setProfile(prof);
        setProfileName(prof.full_name ?? "");
        setProfilePhone(prof.phone ?? "");
        setAddrName((prev) => prev || prof.full_name || "");
        setAddrPhone((prev) => prev || prof.phone || "");
      } else {
        const assignedRole = isAdminRole(null, email) ? "super_admin" : "customer";
        if (email) {
          await supabase.from("profiles").upsert(
            {
              id: uid,
              email,
              role: assignedRole,
            },
            { onConflict: "id" }
          );
        }
        setProfile({
          id: uid,
          email,
          full_name: null,
          phone: null,
          avatar_url: null,
          role: assignedRole,
          created_at: new Date().toISOString(),
        });
      }

      const ordersData = (ordersRes as { orders?: Order[] }).orders ?? [];
      setOrders(ordersData);
      if (ordersData.length > 0) {
        setExpandedOrders({ [ordersData[0].id]: true });
      }

      setAddresses((addressesRes.data ?? []) as Address[]);
      setWishlist(
        ((wishlistRes.data ?? []) as WishlistItem[]).filter((w) => Boolean(w.product))
      );
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function checkAuth() {
      if (!isSupabaseConfigured()) {
        if (active) setAuthLoading(false);
        return;
      }

      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active) return;

      if (user) {
        setUserId(user.id);
        setUserEmail(user.email ?? "");
        await loadAccountData(user.id, user.email ?? "");
      } else {
        setUserId(null);
      }
      setAuthLoading(false);
    }

    void checkAuth();
    return () => {
      active = false;
    };
  }, [loadAccountData]);

  const handleSignOut = async () => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    await supabase.auth.signOut();
    info("Signed out", "You have been signed out of Mandi Store.");
    router.push("/");
    router.refresh();
  };

  const handleSaveProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!userId) return;

    const cleanedPhone = profilePhone.replace(/[\s-]/g, "");
    if (cleanedPhone && !BD_PHONE_REGEX.test(cleanedPhone)) {
      showError("Invalid phone", "Please enter a valid 11-digit BD mobile number (01XXXXXXXXX).");
      return;
    }

    setSavingProfile(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: profileName.trim() || null,
          phone: cleanedPhone || null,
        })
        .eq("id", userId);

      if (error) {
        showError("Update failed", error.message);
        return;
      }

      setProfile((prev) =>
        prev
          ? { ...prev, full_name: profileName.trim() || null, phone: cleanedPhone || null }
          : prev
      );
      success("Profile updated", "Your account details have been saved.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!userId) return;

    const cleanedPhone = addrPhone.replace(/[\s-]/g, "");
    if (!BD_PHONE_REGEX.test(cleanedPhone)) {
      showError("Invalid phone", "Please enter a valid 11-digit BD mobile number (01XXXXXXXXX).");
      return;
    }

    setSavingAddress(true);
    try {
      const supabase = createClient();
      const shouldBeDefault = addrDefault || addresses.length === 0;

      if (shouldBeDefault) {
        await supabase.from("addresses").update({ is_default: false }).eq("user_id", userId);
      }

      const { data, error } = await supabase
        .from("addresses")
        .insert({
          user_id: userId,
          label: addrLabel.trim() || "Home",
          full_name: addrName.trim(),
          phone: cleanedPhone,
          division: addrDivision,
          district: addrDistrict,
          upazila: addrUpazila.trim(),
          detailed_address: addrDetailed.trim(),
          is_default: shouldBeDefault,
        })
        .select("*")
        .single();

      if (error || !data) {
        showError("Could not save address", error?.message ?? "Please try again.");
        return;
      }

      const newAddr = data as Address;
      setAddresses((prev) => {
        const updated = shouldBeDefault
          ? prev.map((a) => ({ ...a, is_default: false }))
          : prev;
        return [newAddr, ...updated];
      });

      setShowAddressForm(false);
      setAddrUpazila("");
      setAddrDetailed("");
      setAddrDefault(false);
      success("Address added", "Your new Bangladesh delivery address has been saved.");
    } finally {
      setSavingAddress(false);
    }
  };

  const handleSetDefaultAddress = async (addressId: string) => {
    if (!userId) return;
    const supabase = createClient();
    await supabase.from("addresses").update({ is_default: false }).eq("user_id", userId);
    const { error } = await supabase
      .from("addresses")
      .update({ is_default: true })
      .eq("id", addressId)
      .eq("user_id", userId);

    if (error) {
      showError("Update failed", error.message);
      return;
    }

    setAddresses((prev) =>
      prev.map((a) => ({ ...a, is_default: a.id === addressId }))
    );
    success("Default address updated", "This address will be pre-selected at checkout.");
  };

  const handleDeleteAddress = async (addressId: string) => {
    if (!userId) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("addresses")
      .delete()
      .eq("id", addressId)
      .eq("user_id", userId);

    if (error) {
      showError("Delete failed", error.message);
      return;
    }

    setAddresses((prev) => prev.filter((a) => a.id !== addressId));
    info("Address deleted", "Delivery address removed from your account.");
  };

  const handleRemoveWishlist = async (wishlistId: string) => {
    if (!userId) return;
    const supabase = createClient();
    await supabase.from("wishlist").delete().eq("id", wishlistId).eq("user_id", userId);
    setWishlist((prev) => prev.filter((w) => w.id !== wishlistId));
    info("Removed from wishlist");
  };

  const handleMoveWishlistToCart = async (item: WishlistItem) => {
    if (!item.product) return;
    await addItem(item.product, 1, {});
    success("Added to cart", `${item.product.name} added to your shopping cart.`);
  };

  const toggleOrderExpand = (orderId: string) => {
    setExpandedOrders((prev) => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  if (authLoading) {
    return (
      <div className="mandi-container py-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
          <div className="mandi-card h-64 animate-pulse" />
          <div className="mandi-card h-96 animate-pulse lg:col-span-3" />
        </div>
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="mandi-container py-12">
        <div className="mandi-card mx-auto max-w-md px-6 py-12 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-sky-soft text-sky-primary">
            <User className="h-8 w-8" />
          </div>
          <h1 className="text-xl font-bold text-ink-primary">Sign in to Your Account</h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Track your Mandi Store orders, manage saved Bangladesh delivery addresses, and view
            your wishlist.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link href="/login?redirect=/account" className="btn-sky px-6 py-2.5">
              <LogIn className="h-4 w-4" />
              Sign In
            </Link>
            <Link href="/signup?redirect=/account" className="btn-sky-outline px-6 py-2.5">
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const showAdminShortcut = isAdminRole(profile?.role, profile?.email ?? userEmail);

  const navItems: Array<{ id: AccountTab; label: string; icon: React.ReactNode; count?: number }> =
    [
      {
        id: "orders",
        label: "My Orders",
        icon: <Package className="h-4 w-4" />,
        count: orders.length,
      },
      { id: "profile", label: "Profile", icon: <User className="h-4 w-4" /> },
      {
        id: "addresses",
        label: "Addresses",
        icon: <MapPin className="h-4 w-4" />,
        count: addresses.length,
      },
      {
        id: "wishlist",
        label: "Wishlist",
        icon: <Heart className="h-4 w-4" />,
        count: wishlist.length,
      },
    ];

  const adminDenied = searchParams.get("admin_denied") === "1";

  return (
    <div className="mandi-container py-6 sm:py-8">
      {adminDenied && !showAdminShortcut && (
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs text-amber-900">
          <p className="font-bold">Admin Dashboard Access Restricted</p>
          <p className="mt-0.5 leading-relaxed">
            You are currently signed in as <strong>{userEmail}</strong> (Customer). To open the
            Admin Panel, sign out and sign in with your authorized Admin / Super Admin account, or
            have the Super Admin grant your account Admin privileges at{" "}
            <span className="font-mono">/admin/users</span>.
          </p>
        </div>
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Sidebar */}
        <aside className="lg:col-span-1">
          <div className="mandi-card overflow-hidden">
            <div className="bg-gradient-to-r from-sky-primary to-sky-dark p-5 text-white">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/20 text-lg font-bold">
                  {(profile?.full_name || userEmail || "U").charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">
                    {profile?.full_name || "Mandi Customer"}
                  </p>
                  <p className="truncate text-xs text-sky-100">{userEmail}</p>
                </div>
              </div>
              {showAdminShortcut && (
                <Link
                  href="/admin"
                  className="mt-3.5 flex items-center justify-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-bold text-sky-dark shadow-sm transition-colors hover:bg-sky-soft"
                >
                  <Shield className="h-3.5 w-3.5" />
                  Open Admin Dashboard
                </Link>
              )}
            </div>

            <nav className="space-y-1 p-3">
              {navItems.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTab(tab.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-sky-soft text-sky-dark font-semibold"
                        : "text-ink-secondary hover:bg-slate-50 hover:text-ink-primary"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {tab.icon}
                      {tab.label}
                    </span>
                    {tab.count !== undefined && tab.count > 0 && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          isActive
                            ? "bg-sky-primary text-white"
                            : "bg-slate-100 text-ink-secondary"
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}

              <div className="border-t border-card-border pt-2">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            </nav>
          </div>
        </aside>

        {/* Main Content */}
        <section className="lg:col-span-3">
          {/* ORDERS TAB */}
          {activeTab === "orders" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-bold text-ink-primary">My Orders</h1>
                <Link href="/products" className="text-xs font-semibold text-sky-primary hover:underline">
                  Continue Shopping
                </Link>
              </div>

              {ordersLoading ? (
                <div className="mandi-card flex items-center justify-center py-14">
                  <Loader2 className="h-6 w-6 animate-spin text-sky-primary" />
                </div>
              ) : orders.length === 0 ? (
                <div className="mandi-card px-6 py-12 text-center">
                  <Package className="mx-auto h-12 w-12 text-sky-primary/70" />
                  <h2 className="mt-3 text-base font-bold text-ink-primary">No orders yet</h2>
                  <p className="mt-1 text-sm text-ink-secondary">
                    When you place an order, you can track every step right here.
                  </p>
                  <Link href="/products" className="btn-sky mt-5 px-5 py-2.5">
                    Start Shopping
                  </Link>
                </div>
              ) : (
                orders.map((order) => {
                  const isCancelled = order.order_status === "cancelled";
                  const currentStepIndex = ORDER_STATUS_STEPS.indexOf(order.order_status);
                  const isExpanded = Boolean(expandedOrders[order.id]);

                  return (
                    <div key={order.id} className="mandi-card overflow-hidden">
                      {/* Order Header */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-card-border bg-slate-50 px-5 py-3.5">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-bold text-ink-primary">
                              {order.order_number}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                isCancelled
                                  ? "bg-red-100 text-red-700"
                                  : order.order_status === "delivered"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : "bg-sky-soft text-sky-dark"
                              }`}
                            >
                              {ORDER_STATUS_LABELS[order.order_status]}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-ink-secondary">
                            Placed on {formatDateBD(order.created_at)}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-right">
                          <div>
                            <p className="text-base font-bold text-sky-dark">
                              {formatBDT(order.total_amount)}
                            </p>
                            <div className="flex items-center justify-end gap-1.5 text-[11px]">
                              <span className="font-semibold text-ink-primary">
                                {PAYMENT_METHOD_LABELS[order.payment_method]}
                              </span>
                              <span className="text-slate-300">•</span>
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
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="p-5">
                        {/* TrxID info for mobile banking */}
                        {order.trx_id && (
                          <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-sky-soft/50 px-3.5 py-2 text-xs text-sky-dark">
                            <span>
                              <strong>Sender:</strong> {order.sender_number}
                            </span>
                            <span>
                              <strong>TrxID:</strong>{" "}
                              <span className="font-mono font-bold">{order.trx_id}</span>
                            </span>
                          </div>
                        )}

                        {/* Visual Order Tracker */}
                        {isCancelled ? (
                          <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                            <XCircle className="h-5 w-5 shrink-0" />
                            <span>This order has been cancelled.</span>
                          </div>
                        ) : (
                          <div className="py-2">
                            <div className="flex items-center justify-between">
                              {ORDER_STATUS_STEPS.map((step, idx) => {
                                const completed = idx <= currentStepIndex;
                                const isCurrent = idx === currentStepIndex;
                                return (
                                  <React.Fragment key={step}>
                                    <div className="flex flex-col items-center text-center">
                                      <div
                                        className={`flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors ${
                                          completed
                                            ? "border-sky-primary bg-sky-primary text-white"
                                            : "border-slate-200 bg-white text-slate-400"
                                        } ${isCurrent ? "ring-4 ring-sky-soft" : ""}`}
                                      >
                                        {completed ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                                      </div>
                                      <span
                                        className={`mt-1.5 text-[10px] font-semibold sm:text-xs ${
                                          completed ? "text-sky-dark" : "text-slate-400"
                                        }`}
                                      >
                                        {ORDER_STATUS_LABELS[step]}
                                      </span>
                                    </div>
                                    {idx < ORDER_STATUS_STEPS.length - 1 && (
                                      <div
                                        className={`mx-1 mb-5 h-1 flex-1 rounded-full ${
                                          idx < currentStepIndex ? "bg-sky-primary" : "bg-slate-200"
                                        }`}
                                      />
                                    )}
                                  </React.Fragment>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Expand / Collapse Items */}
                        <div className="mt-4 border-t border-card-border pt-3">
                          <button
                            type="button"
                            onClick={() => toggleOrderExpand(order.id)}
                            className="flex w-full items-center justify-between text-xs font-semibold text-sky-primary hover:text-sky-dark"
                          >
                            <span>
                              {isExpanded ? "Hide Order Details" : "View Order Items & Address"} (
                              {order.items?.length ?? 0}{" "}
                              {(order.items?.length ?? 0) === 1 ? "item" : "items"})
                            </span>
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </button>

                          {isExpanded && (
                            <div className="mt-3 space-y-3">
                              <div className="divide-y divide-card-border rounded-lg border border-card-border">
                                {(order.items ?? []).map((item) => {
                                  const variants = Object.entries(item.selected_variants ?? {});
                                  return (
                                    <div
                                      key={item.id}
                                      className="flex items-center justify-between gap-3 p-3 text-xs"
                                    >
                                      <div className="flex items-center gap-3 min-w-0">
                                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-card-border bg-slate-50">
                                          {item.product_image ? (
                                            <img
                                              src={item.product_image}
                                              alt={item.product_name}
                                              loading="lazy"
                                              className="h-full w-full object-cover"
                                            />
                                          ) : (
                                            <div className="flex h-full w-full items-center justify-center text-slate-300">
                                              <Package className="h-5 w-5" />
                                            </div>
                                          )}
                                        </div>
                                        <div className="min-w-0">
                                          <p className="truncate font-semibold text-ink-primary">
                                            {item.product_name}
                                          </p>
                                          {variants.length > 0 && (
                                            <p className="text-[11px] text-ink-secondary">
                                              {variants.map(([k, v]) => `${k}: ${v}`).join(" · ")}
                                            </p>
                                          )}
                                          <p className="text-ink-secondary">
                                            {formatBDT(item.unit_price)} × {item.quantity}
                                          </p>
                                        </div>
                                      </div>
                                      <p className="shrink-0 font-bold text-ink-primary">
                                        {formatBDT(item.line_total)}
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>

                              <div className="grid grid-cols-1 gap-3 rounded-lg bg-slate-50 p-3 text-xs sm:grid-cols-2">
                                <div>
                                  <p className="font-semibold text-ink-primary">Shipping To</p>
                                  <p className="mt-0.5 text-ink-secondary">
                                    {order.customer_name} ({order.customer_phone})
                                  </p>
                                  <p className="text-ink-secondary">
                                    {order.detailed_address}, {order.upazila}, {order.district},{" "}
                                    {order.division}
                                  </p>
                                </div>
                                <div className="space-y-1 sm:text-right">
                                  <p className="text-ink-secondary">
                                    Subtotal: <strong>{formatBDT(order.subtotal)}</strong>
                                  </p>
                                  <p className="text-ink-secondary">
                                    Delivery:{" "}
                                    <strong>
                                      {order.delivery_fee === 0
                                        ? "FREE"
                                        : formatBDT(order.delivery_fee)}
                                    </strong>
                                  </p>
                                  {order.discount_amount > 0 && (
                                    <p className="text-emerald-600">
                                      Discount: <strong>-{formatBDT(order.discount_amount)}</strong>
                                    </p>
                                  )}
                                  <p className="text-sm font-bold text-sky-dark">
                                    Total: {formatBDT(order.total_amount)}
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* PROFILE TAB */}
          {activeTab === "profile" && (
            <div className="mandi-card p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-card-border pb-4">
                <div>
                  <h1 className="text-xl font-bold text-ink-primary">Profile Settings</h1>
                  <p className="text-xs text-ink-secondary">
                    Manage your personal details and contact number.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-sky-soft px-3 py-1 text-xs font-bold uppercase tracking-wide text-sky-dark">
                    {profile?.role ?? "customer"}
                  </span>
                  {showAdminShortcut && (
                    <Link href="/admin" className="btn-sky px-3.5 py-1.5 text-xs">
                      <Shield className="h-3.5 w-3.5" />
                      Admin Panel
                    </Link>
                  )}
                </div>
              </div>

              <form onSubmit={handleSaveProfile} className="max-w-lg space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink-primary">
                    Email Address
                  </label>
                  <input
                    type="email"
                    disabled
                    value={profile?.email ?? userEmail}
                    className="input-field cursor-not-allowed bg-slate-50 text-ink-secondary"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-name"
                    className="mb-1.5 block text-xs font-semibold text-ink-primary"
                  >
                    Full Name
                  </label>
                  <input
                    id="profile-name"
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    placeholder="Your full name"
                    className="input-field"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-phone"
                    className="mb-1.5 block text-xs font-semibold text-ink-primary"
                  >
                    Bangladesh Mobile Number
                  </label>
                  <input
                    id="profile-phone"
                    type="tel"
                    value={profilePhone}
                    onChange={(e) => setProfilePhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="input-field"
                  />
                </div>

                <button type="submit" disabled={savingProfile} className="btn-sky px-6 py-2.5">
                  {savingProfile ? "Saving..." : "Save Changes"}
                </button>
              </form>
            </div>
          )}

          {/* ADDRESSES TAB */}
          {activeTab === "addresses" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-ink-primary">Saved Addresses</h1>
                  <p className="text-xs text-ink-secondary">
                    Save your home or office Bangladesh addresses for 1-click checkout.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddressForm((prev) => !prev)}
                  className="btn-sky px-4 py-2 text-xs"
                >
                  <Plus className="h-4 w-4" />
                  {showAddressForm ? "Cancel" : "Add New Address"}
                </button>
              </div>

              {showAddressForm && (
                <form onSubmit={handleAddAddress} className="mandi-card space-y-4 p-5">
                  <h2 className="text-sm font-bold text-ink-primary">New Delivery Address</h2>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-ink-primary">
                        Address Label *
                      </label>
                      <input
                        type="text"
                        required
                        value={addrLabel}
                        onChange={(e) => setAddrLabel(e.target.value)}
                        placeholder="Home, Office, etc."
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-ink-primary">
                        Recipient Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={addrName}
                        onChange={(e) => setAddrName(e.target.value)}
                        placeholder="Full name"
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-ink-primary">
                        Phone Number *
                      </label>
                      <input
                        type="tel"
                        required
                        value={addrPhone}
                        onChange={(e) => setAddrPhone(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-ink-primary">
                        Division *
                      </label>
                      <select
                        value={addrDivision}
                        onChange={(e) => {
                          const nextDiv = e.target.value;
                          setAddrDivision(nextDiv);
                          setAddrDistrict(DISTRICTS_BY_DIVISION[nextDiv]?.[0] ?? "");
                        }}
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
                      <label className="mb-1 block text-xs font-semibold text-ink-primary">
                        District *
                      </label>
                      <select
                        value={addrDistrict}
                        onChange={(e) => setAddrDistrict(e.target.value)}
                        className="input-field"
                      >
                        {(DISTRICTS_BY_DIVISION[addrDivision] ?? []).map((dist) => (
                          <option key={dist} value={dist}>
                            {dist}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-ink-primary">
                        Area / Upazila *
                      </label>
                      <input
                        type="text"
                        required
                        value={addrUpazila}
                        onChange={(e) => setAddrUpazila(e.target.value)}
                        placeholder="e.g. Mirpur 10, Gulshan 2"
                        className="input-field"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-ink-primary">
                        Detailed Address *
                      </label>
                      <input
                        type="text"
                        required
                        value={addrDetailed}
                        onChange={(e) => setAddrDetailed(e.target.value)}
                        placeholder="House, Road, Block, Apartment"
                        className="input-field"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs font-medium text-ink-primary">
                    <input
                      type="checkbox"
                      checked={addrDefault}
                      onChange={(e) => setAddrDefault(e.target.checked)}
                      className="h-4 w-4 accent-sky-primary"
                    />
                    Set as default delivery address
                  </label>

                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={savingAddress}
                      className="btn-sky px-5 py-2 text-xs"
                    >
                      {savingAddress ? "Saving..." : "Save Address"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddressForm(false)}
                      className="btn-sky-outline px-4 py-2 text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {addresses.length === 0 ? (
                <div className="mandi-card px-6 py-12 text-center">
                  <MapPin className="mx-auto h-10 w-10 text-sky-primary/70" />
                  <h2 className="mt-3 text-base font-bold text-ink-primary">No saved addresses</h2>
                  <p className="mt-1 text-sm text-ink-secondary">
                    Add your Bangladesh delivery address for faster checkout.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {addresses.map((addr) => (
                    <div key={addr.id} className="mandi-card flex flex-col justify-between p-4">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-ink-primary">
                            {addr.label}
                          </span>
                          {addr.is_default && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-sky-soft px-2.5 py-0.5 text-[11px] font-bold text-sky-dark">
                              <Star className="h-3 w-3 fill-sky-primary text-sky-primary" />
                              Default
                            </span>
                          )}
                        </div>
                        <p className="mt-2 text-sm font-bold text-ink-primary">{addr.full_name}</p>
                        <p className="text-xs text-ink-secondary">{addr.phone}</p>
                        <p className="mt-1.5 text-xs text-ink-secondary">
                          {addr.detailed_address}, {addr.upazila}, {addr.district}, {addr.division}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-card-border pt-3">
                        {!addr.is_default ? (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultAddress(addr.id)}
                            className="text-xs font-semibold text-sky-primary hover:text-sky-dark hover:underline"
                          >
                            Set as Default
                          </button>
                        ) : (
                          <span className="text-xs text-ink-secondary">Primary address</span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(addr.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* WISHLIST TAB */}
          {activeTab === "wishlist" && (
            <div className="space-y-4">
              <h1 className="text-xl font-bold text-ink-primary">My Wishlist</h1>

              {wishlist.length === 0 ? (
                <div className="mandi-card px-6 py-12 text-center">
                  <Heart className="mx-auto h-10 w-10 text-sky-primary/70" />
                  <h2 className="mt-3 text-base font-bold text-ink-primary">
                    Your wishlist is empty
                  </h2>
                  <p className="mt-1 text-sm text-ink-secondary">
                    Save your favorite products to buy them later.
                  </p>
                  <Link href="/products" className="btn-sky mt-5 px-5 py-2.5">
                    Explore Products
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {wishlist.map((item) => {
                    const product = item.product;
                    if (!product) return null;
                    const price = getEffectivePrice(product.price, product.discount_price);
                    const hasDiscount =
                      product.discount_price !== null &&
                      product.discount_price > 0 &&
                      product.discount_price < product.price;

                    return (
                      <div key={item.id} className="mandi-card flex flex-col overflow-hidden">
                        <Link
                          href={`/products/${product.slug}`}
                          className="relative aspect-square w-full overflow-hidden bg-slate-50"
                        >
                          {product.images?.[0] ? (
                            <img
                              src={product.images[0]}
                              alt={product.name}
                              loading="lazy"
                              className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-slate-300">
                              <Package className="h-10 w-10" />
                            </div>
                          )}
                        </Link>
                        <div className="flex flex-1 flex-col justify-between p-4">
                          <div>
                            <Link
                              href={`/products/${product.slug}`}
                              className="line-clamp-2 text-sm font-semibold text-ink-primary hover:text-sky-primary"
                            >
                              {product.name}
                            </Link>
                            <div className="mt-1.5 flex items-baseline gap-2">
                              <span className="text-base font-bold text-sky-dark">
                                {formatBDT(price)}
                              </span>
                              {hasDiscount && (
                                <span className="text-xs text-slate-400 line-through">
                                  {formatBDT(product.price)}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="mt-4 flex items-center gap-2">
                            <button
                              type="button"
                              disabled={product.stock <= 0}
                              onClick={() => handleMoveWishlistToCart(item)}
                              className="btn-sky flex-1 py-2 text-xs"
                            >
                              <ShoppingCart className="h-3.5 w-3.5" />
                              {product.stock > 0 ? "Add to Cart" : "Out of Stock"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveWishlist(item.id)}
                              className="rounded-lg border border-card-border p-2 text-slate-400 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                              aria-label="Remove from wishlist"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <StorefrontShell>
      <Suspense
        fallback={
          <div className="mandi-container py-10">
            <div className="mandi-card h-96 animate-pulse" />
          </div>
        }
      >
        <AccountPortalContent />
      </Suspense>
    </StorefrontShell>
  );
}
