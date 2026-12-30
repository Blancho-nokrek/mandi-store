"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  CheckCircle2,
  Printer,
  Copy,
  RefreshCw,
  ShoppingCart,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import type {
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  StoreSettingsMap,
} from "@/types/database";
import {
  DEFAULT_STORE_SETTINGS,
  formatBDT,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/constants";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/ToastProvider";
import { InvoiceModal } from "@/components/admin/InvoiceModal";

const ORDER_STATUS_OPTIONS: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

const PAYMENT_METHOD_OPTIONS: PaymentMethod[] = [
  "cod",
  "bkash",
  "nagad",
  "rocket",
];

const PAYMENT_STATUS_OPTIONS: PaymentStatus[] = [
  "unpaid",
  "pending_verification",
  "verified",
  "failed",
  "refunded",
];

export default function AdminOrdersPage() {
  const { success, error: showError } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [settings, setSettings] = useState<StoreSettingsMap>(
    DEFAULT_STORE_SETTINGS
  );
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [methodFilter, setMethodFilter] = useState<string>("all");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>("all");

  const loadOrders = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const [ordersRes, settingsRes] = await Promise.all([
        supabase
          .from("orders")
          .select("*, items:order_items(*)")
          .order("created_at", { ascending: false })
          .limit(200),
        fetch("/api/admin/settings").catch(() => null),
      ]);

      if (ordersRes.error) throw ordersRes.error;
      setOrders((ordersRes.data as Order[] | null) ?? []);

      if (settingsRes && settingsRes.ok) {
        const parsed = (await settingsRes.json()) as {
          settings?: StoreSettingsMap;
        };
        if (parsed.settings) {
          setSettings(parsed.settings);
        }
      }
    } catch (err) {
      showError(
        "Failed to load orders",
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "all" && order.order_status !== statusFilter) {
        return false;
      }
      if (methodFilter !== "all" && order.payment_method !== methodFilter) {
        return false;
      }
      if (
        paymentStatusFilter !== "all" &&
        order.payment_status !== paymentStatusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        order.order_number.toLowerCase().includes(q) ||
        order.customer_name.toLowerCase().includes(q) ||
        order.customer_phone.toLowerCase().includes(q) ||
        (order.trx_id ?? "").toLowerCase().includes(q) ||
        (order.sender_number ?? "").toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter, methodFilter, paymentStatusFilter]);

  const updateOrder = async (
    orderId: string,
    payload: { order_status?: OrderStatus; payment_status?: PaymentStatus },
    successTitle: string
  ) => {
    setUpdatingId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { order?: Order; error?: string };
      if (!res.ok || !json.order) {
        throw new Error(json.error || "Failed to update order");
      }

      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? json.order! : o))
      );
      if (invoiceOrder?.id === orderId) {
        setInvoiceOrder(json.order);
      }
      success(successTitle, json.order.order_number);
    } catch (err) {
      showError(
        "Update failed",
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCopy = (value: string, label: string) => {
    void navigator.clipboard?.writeText(value);
    success(`Copied ${label}`, value);
  };

  const pendingVerificationCount = useMemo(
    () =>
      orders.filter((o) => o.payment_status === "pending_verification").length,
    [orders]
  );

  return (
    <div className="space-y-5">
      {/* Pending TrxID Alert Banner */}
      {pendingVerificationCount > 0 && (
        <div className="no-print flex flex-col justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5 text-amber-900">
            <ShieldCheck className="h-5 w-5 shrink-0 text-amber-600" />
            <p className="text-xs font-semibold sm:text-sm">
              {pendingVerificationCount} order
              {pendingVerificationCount > 1 ? "s" : ""} awaiting bKash / Nagad /
              Rocket TrxID verification.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPaymentStatusFilter("pending_verification")}
            className="self-start rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 sm:self-auto"
          >
            Show Pending Verification
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="no-print mandi-card flex flex-col gap-3 p-4">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Order #, Phone, Customer, TrxID..."
              className="input-field pl-9"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field"
          >
            <option value="all">All Order Statuses</option>
            {ORDER_STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {ORDER_STATUS_LABELS[st]}
              </option>
            ))}
          </select>

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="input-field"
          >
            <option value="all">All Payment Methods</option>
            {PAYMENT_METHOD_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {PAYMENT_METHOD_LABELS[m]}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value)}
              className="input-field flex-1"
            >
              <option value="all">All Payment Status</option>
              {PAYMENT_STATUS_OPTIONS.map((ps) => (
                <option key={ps} value={ps}>
                  {PAYMENT_STATUS_LABELS[ps]}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void loadOrders()}
              className="rounded-lg border border-card-border bg-white px-3 text-ink-secondary hover:bg-sky-soft hover:text-sky-dark"
              title="Refresh orders"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="no-print mandi-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-card-border bg-slate-50 text-ink-secondary">
                <th className="px-4 py-3 font-semibold">Order &amp; Date</th>
                <th className="px-4 py-3 font-semibold">Customer &amp; Address</th>
                <th className="px-4 py-3 font-semibold">Payment &amp; TrxID</th>
                <th className="px-4 py-3 font-semibold">Total</th>
                <th className="px-4 py-3 font-semibold">Order Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-card-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-ink-secondary">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-sky-primary" />
                    <p className="mt-2">Loading orders...</p>
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-ink-secondary">
                    <ShoppingCart className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 font-semibold text-ink-primary">
                      No matching orders found
                    </p>
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const isBusy = updatingId === order.id;
                  const canVerify =
                    order.payment_status === "unpaid" ||
                    order.payment_status === "pending_verification";

                  return (
                    <tr key={order.id} className="align-top hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold text-sky-dark">
                          {order.order_number}
                        </p>
                        <p className="mt-0.5 text-[11px] text-ink-secondary">
                          {new Date(order.created_at).toLocaleDateString(
                            "en-BD",
                            {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            }
                          )}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {(order.items ?? []).length} item
                          {(order.items ?? []).length === 1 ? "" : "s"}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink-primary">
                          {order.customer_name}
                        </p>
                        <p className="text-[11px] font-medium text-ink-secondary">
                          {order.customer_phone}
                        </p>
                        <p className="mt-0.5 max-w-[220px] truncate text-[11px] text-slate-500">
                          {order.upazila}, {order.district}, {order.division}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-ink-primary">
                            {PAYMENT_METHOD_LABELS[order.payment_method]}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              order.payment_status === "verified"
                                ? "bg-emerald-100 text-emerald-700"
                                : order.payment_status === "pending_verification"
                                ? "bg-amber-100 text-amber-800"
                                : order.payment_status === "failed"
                                ? "bg-red-100 text-red-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {PAYMENT_STATUS_LABELS[order.payment_status]}
                          </span>
                        </div>

                        {order.sender_number && (
                          <p className="mt-1 text-[11px] text-ink-secondary">
                            Sender:{" "}
                            <span className="font-mono font-semibold text-ink-primary">
                              {order.sender_number}
                            </span>
                          </p>
                        )}

                        {order.trx_id && (
                          <div className="mt-0.5 flex items-center gap-1 text-[11px]">
                            <span className="text-ink-secondary">TrxID:</span>
                            <span className="rounded bg-sky-soft px-1.5 py-0.5 font-mono font-bold text-sky-dark">
                              {order.trx_id}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(order.trx_id!, "TrxID")}
                              className="text-slate-400 hover:text-sky-dark"
                              title="Copy TrxID"
                            >
                              <Copy className="h-3 w-3" />
                            </button>
                          </div>
                        )}

                        {canVerify && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void updateOrder(
                                order.id,
                                {
                                  payment_status: "verified",
                                  ...(order.order_status === "pending"
                                    ? { order_status: "confirmed" }
                                    : {}),
                                },
                                "Payment verified"
                              )
                            }
                            className="mt-2 inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {order.payment_method === "cod"
                              ? "Mark Paid / Verified"
                              : "Verify TrxID"}
                          </button>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <p className="font-bold text-ink-primary">
                          {formatBDT(order.total_amount)}
                        </p>
                        <p className="text-[10px] text-ink-secondary">
                          Delivery:{" "}
                          {order.delivery_fee === 0
                            ? "Free"
                            : formatBDT(order.delivery_fee)}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <select
                          disabled={isBusy}
                          value={order.order_status}
                          onChange={(e) =>
                            void updateOrder(
                              order.id,
                              { order_status: e.target.value as OrderStatus },
                              "Order status updated"
                            )
                          }
                          className="rounded-lg border border-card-border bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-primary focus:border-sky-primary focus:outline-none focus:ring-2 focus:ring-sky-primary/20 disabled:opacity-60"
                        >
                          {ORDER_STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {ORDER_STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(order)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-sky-primary bg-sky-soft/40 px-2.5 py-1.5 text-xs font-semibold text-sky-dark transition-colors hover:bg-sky-primary hover:text-white"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Invoice
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Printable Invoice Modal */}
      <InvoiceModal
        order={invoiceOrder}
        settings={settings}
        onClose={() => setInvoiceOrder(null)}
      />
    </div>
  );
}
