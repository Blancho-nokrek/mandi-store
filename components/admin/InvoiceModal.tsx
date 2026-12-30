"use client";

import React from "react";
import { Printer, X, Phone, Mail, MapPin, CheckCircle2 } from "lucide-react";
import type { Order, StoreSettingsMap } from "@/types/database";
import {
  SITE_NAME,
  formatBDT,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/constants";

interface InvoiceModalProps {
  order: Order | null;
  settings: StoreSettingsMap;
  onClose: () => void;
}

export function InvoiceModal({ order, settings, onClose }: InvoiceModalProps) {
  if (!order) return null;

  const formattedDate = new Date(order.created_at).toLocaleString("en-BD", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-3 backdrop-blur-sm sm:p-6 print:static print:bg-white print:p-0">
      <div className="relative my-4 w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl print:my-0 print:max-w-none print:rounded-none print:shadow-none">
        {/* Top Action Bar (hidden on print) */}
        <div className="no-print flex items-center justify-between border-b border-card-border bg-slate-50 px-5 py-3">
          <p className="text-sm font-semibold text-ink-primary">
            Invoice Preview — {order.order_number}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="btn-sky py-2 text-xs"
            >
              <Printer className="h-4 w-4" />
              Print Invoice
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-card-border bg-white p-2 text-ink-secondary hover:bg-slate-100 hover:text-ink-primary"
              aria-label="Close invoice"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Content */}
        <div className="p-6 sm:p-8 print:p-6">
          {/* Header */}
          <div className="flex flex-col justify-between gap-4 border-b-2 border-sky-primary pb-6 sm:flex-row sm:items-start">
            <div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-primary text-lg font-extrabold text-white">
                  M
                </div>
                <div>
                  <h2 className="text-xl font-extrabold tracking-tight text-sky-dark">
                    {SITE_NAME}
                  </h2>
                  <p className="text-xs font-medium text-ink-secondary">
                    Bangladesh Online Marketplace
                  </p>
                </div>
              </div>
              <div className="mt-3 space-y-1 text-xs text-ink-secondary">
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-sky-primary" />
                  {settings.store_address}
                </p>
                <p className="flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-sky-primary" />
                  {settings.support_phone}
                </p>
                <p className="flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-sky-primary" />
                  {settings.support_email}
                </p>
              </div>
            </div>

            <div className="sm:text-right">
              <span className="inline-block rounded-lg bg-sky-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-sky-dark">
                TAX / SALES INVOICE
              </span>
              <p className="mt-2 text-lg font-bold text-ink-primary">
                {order.order_number}
              </p>
              <p className="text-xs text-ink-secondary">Date: {formattedDate}</p>
              <div className="mt-2 flex flex-wrap gap-1.5 sm:justify-end">
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-ink-primary">
                  Order: {ORDER_STATUS_LABELS[order.order_status]}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    order.payment_status === "verified"
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  Payment: {PAYMENT_STATUS_LABELS[order.payment_status]}
                </span>
              </div>
            </div>
          </div>

          {/* Customer & Payment Info */}
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-card-border bg-slate-50/70 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-sky-dark">
                Bill &amp; Ship To
              </p>
              <p className="mt-1.5 text-sm font-bold text-ink-primary">
                {order.customer_name}
              </p>
              <p className="text-xs text-ink-secondary">{order.customer_phone}</p>
              {order.customer_email && (
                <p className="text-xs text-ink-secondary">{order.customer_email}</p>
              )}
              <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                {order.detailed_address}
                <br />
                {order.upazila}, {order.district}, {order.division}
              </p>
            </div>

            <div className="rounded-xl border border-card-border bg-slate-50/70 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-sky-dark">
                Payment Details
              </p>
              <div className="mt-2 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Method:</span>
                  <span className="font-semibold text-ink-primary">
                    {PAYMENT_METHOD_LABELS[order.payment_method]}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-secondary">Status:</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-ink-primary">
                    {order.payment_status === "verified" && (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                    )}
                    {PAYMENT_STATUS_LABELS[order.payment_status]}
                  </span>
                </div>
                {order.sender_number && (
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">Sender Number:</span>
                    <span className="font-mono font-semibold text-ink-primary">
                      {order.sender_number}
                    </span>
                  </div>
                )}
                {order.trx_id && (
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">Transaction ID:</span>
                    <span className="font-mono font-bold text-sky-dark">
                      {order.trx_id}
                    </span>
                  </div>
                )}
                {order.coupon_code && (
                  <div className="flex justify-between">
                    <span className="text-ink-secondary">Coupon Applied:</span>
                    <span className="font-mono font-semibold text-emerald-700">
                      {order.coupon_code}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Itemized Table */}
          <div className="mt-6 overflow-x-auto rounded-xl border border-card-border">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-card-border bg-sky-soft/60 text-sky-dark">
                  <th className="px-4 py-3 font-bold">#</th>
                  <th className="px-4 py-3 font-bold">Item Description</th>
                  <th className="px-4 py-3 text-right font-bold">Unit Price</th>
                  <th className="px-4 py-3 text-center font-bold">Qty</th>
                  <th className="px-4 py-3 text-right font-bold">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-card-border">
                {(order.items ?? []).length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-6 text-center text-ink-secondary"
                    >
                      No line items recorded for this order.
                    </td>
                  </tr>
                ) : (
                  (order.items ?? []).map((item, idx) => {
                    const variantEntries = Object.entries(
                      item.selected_variants ?? {}
                    );
                    return (
                      <tr key={item.id}>
                        <td className="px-4 py-3 text-ink-secondary">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-ink-primary">
                            {item.product_name}
                          </p>
                          {variantEntries.length > 0 && (
                            <p className="mt-0.5 text-[11px] text-ink-secondary">
                              {variantEntries
                                .map(([k, v]) => `${k}: ${v}`)
                                .join(" · ")}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right text-ink-secondary">
                          {formatBDT(item.unit_price)}
                        </td>
                        <td className="px-4 py-3 text-center font-medium text-ink-primary">
                          {item.quantity}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-ink-primary">
                          {formatBDT(item.line_total)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-sm text-xs text-ink-secondary">
              {order.notes && (
                <div className="rounded-lg border border-card-border bg-slate-50 p-3">
                  <p className="font-semibold text-ink-primary">Order Notes:</p>
                  <p className="mt-0.5">{order.notes}</p>
                </div>
              )}
              <p className="mt-3 text-[11px]">
                Thank you for shopping with {SITE_NAME}! For returns or support,
                contact us at {settings.support_phone} or {settings.support_email}.
              </p>
            </div>

            <div className="w-full space-y-2 rounded-xl border border-card-border bg-slate-50 p-4 text-xs sm:w-72">
              <div className="flex justify-between text-ink-secondary">
                <span>Subtotal</span>
                <span className="font-semibold text-ink-primary">
                  {formatBDT(order.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-ink-secondary">
                <span>Delivery Fee</span>
                <span className="font-semibold text-ink-primary">
                  {order.delivery_fee === 0
                    ? "FREE"
                    : formatBDT(order.delivery_fee)}
                </span>
              </div>
              {order.discount_amount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-semibold">
                    -{formatBDT(order.discount_amount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-card-border pt-2 text-sm font-extrabold text-sky-dark">
                <span>Grand Total</span>
                <span>{formatBDT(order.total_amount)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
