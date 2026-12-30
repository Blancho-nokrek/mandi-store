"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Edit3,
  Trash2,
  X,
  TicketPercent,
  Loader2,
} from "lucide-react";
import type { Coupon, DiscountType } from "@/types/database";
import { formatBDT } from "@/lib/constants";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/ToastProvider";

function toDateTimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

interface CouponFormState {
  code: string;
  description: string;
  discount_type: DiscountType;
  discount_value: string;
  min_order_amount: string;
  max_discount_amount: string;
  usage_limit: string;
  expires_at: string;
  is_active: boolean;
}

const EMPTY_FORM: CouponFormState = {
  code: "",
  description: "",
  discount_type: "percentage",
  discount_value: "10",
  min_order_amount: "500",
  max_discount_amount: "",
  usage_limit: "",
  expires_at: "",
  is_active: true,
};

export default function AdminCouponsPage() {
  const { success, error: showError } = useToast();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [form, setForm] = useState<CouponFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadCoupons = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("coupons")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setCoupons((data as Coupon[] | null) ?? []);
    } catch (err) {
      showError(
        "Failed to load coupons",
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    void loadCoupons();
  }, [loadCoupons]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (coupon: Coupon) => {
    setEditing(coupon);
    setForm({
      code: coupon.code,
      description: coupon.description ?? "",
      discount_type: coupon.discount_type,
      discount_value: String(coupon.discount_value),
      min_order_amount: String(coupon.min_order_amount ?? 0),
      max_discount_amount:
        coupon.max_discount_amount !== null &&
        coupon.max_discount_amount !== undefined
          ? String(coupon.max_discount_amount)
          : "",
      usage_limit:
        coupon.usage_limit !== null && coupon.usage_limit !== undefined
          ? String(coupon.usage_limit)
          : "",
      expires_at: toDateTimeLocal(coupon.expires_at),
      is_active: Boolean(coupon.is_active),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = form.code.trim().toUpperCase();
    const discountValue = Number(form.discount_value);

    if (!code) {
      showError("Coupon code is required");
      return;
    }
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      showError("Enter a valid discount value");
      return;
    }
    if (form.discount_type === "percentage" && discountValue > 100) {
      showError("Percentage discount cannot exceed 100%");
      return;
    }

    const payload = {
      code,
      description: form.description.trim() || null,
      discount_type: form.discount_type,
      discount_value: discountValue,
      min_order_amount: Number(form.min_order_amount) || 0,
      max_discount_amount:
        form.max_discount_amount.trim() !== ""
          ? Number(form.max_discount_amount)
          : null,
      usage_limit:
        form.usage_limit.trim() !== "" ? Number(form.usage_limit) : null,
      expires_at: form.expires_at
        ? new Date(form.expires_at).toISOString()
        : null,
      is_active: form.is_active,
    };

    setSaving(true);
    try {
      const supabase = createClient();
      if (editing) {
        const { error } = await supabase
          .from("coupons")
          .update(payload)
          .eq("id", editing.id);
        if (error) throw error;
        success("Coupon updated", code);
      } else {
        const { error } = await supabase.from("coupons").insert(payload);
        if (error) throw error;
        success("Coupon created", code);
      }
      setModalOpen(false);
      await loadCoupons();
    } catch (err) {
      showError(
        "Failed to save coupon",
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (coupon: Coupon) => {
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("coupons")
        .update({ is_active: !coupon.is_active })
        .eq("id", coupon.id);
      if (error) throw error;
      setCoupons((prev) =>
        prev.map((c) =>
          c.id === coupon.id ? { ...c, is_active: !c.is_active } : c
        )
      );
      success(coupon.is_active ? "Coupon disabled" : "Coupon enabled", coupon.code);
    } catch (err) {
      showError(
        "Status update failed",
        err instanceof Error ? err.message : "Unknown error"
      );
    }
  };

  const handleDelete = async (coupon: Coupon) => {
    if (!window.confirm(`Delete promo coupon "${coupon.code}"?`)) return;
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("coupons")
        .delete()
        .eq("id", coupon.id);
      if (error) throw error;
      setCoupons((prev) => prev.filter((c) => c.id !== coupon.id));
      success("Coupon deleted", coupon.code);
    } catch (err) {
      showError(
        "Delete failed",
        err instanceof Error ? err.message : "Unknown error"
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="mandi-card flex items-center justify-between p-4">
        <div>
          <h2 className="text-sm font-bold text-ink-primary">
            Promo Vouchers &amp; Coupons ({coupons.length})
          </h2>
          <p className="text-xs text-ink-secondary">
            Create percentage or fixed BDT discount codes for checkout
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-sky">
          <Plus className="h-4 w-4" />
          Create Coupon
        </button>
      </div>

      <div className="mandi-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-card-border bg-slate-50 text-ink-secondary">
                <th className="px-4 py-3 font-semibold">Code</th>
                <th className="px-4 py-3 font-semibold">Discount</th>
                <th className="px-4 py-3 font-semibold">Min Order / Cap</th>
                <th className="px-4 py-3 font-semibold">Usage</th>
                <th className="px-4 py-3 font-semibold">Expiry</th>
                <th className="px-4 py-3 font-semibold">Active</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-card-border">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-ink-secondary">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-sky-primary" />
                  </td>
                </tr>
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-ink-secondary">
                    <TicketPercent className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 font-semibold text-ink-primary">
                      No promo coupons yet
                    </p>
                  </td>
                </tr>
              ) : (
                coupons.map((coupon) => {
                  const isExpired =
                    coupon.expires_at !== null &&
                    new Date(coupon.expires_at).getTime() < Date.now();
                  return (
                    <tr key={coupon.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <span className="rounded-md bg-sky-soft px-2.5 py-1 font-mono text-xs font-extrabold text-sky-dark">
                          {coupon.code}
                        </span>
                        {coupon.description && (
                          <p className="mt-1 text-[11px] text-ink-secondary">
                            {coupon.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-bold text-ink-primary">
                        {coupon.discount_type === "percentage"
                          ? `${coupon.discount_value}% OFF`
                          : `${formatBDT(coupon.discount_value)} OFF`}
                      </td>
                      <td className="px-4 py-3 text-ink-secondary">
                        <p>Min: {formatBDT(coupon.min_order_amount)}</p>
                        {coupon.max_discount_amount ? (
                          <p className="text-[11px]">
                            Max cap: {formatBDT(coupon.max_discount_amount)}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 font-mono text-ink-primary">
                        {coupon.used_count} / {coupon.usage_limit ?? "∞"}
                      </td>
                      <td className="px-4 py-3">
                        {coupon.expires_at ? (
                          <span
                            className={`text-[11px] font-medium ${
                              isExpired ? "text-red-600" : "text-ink-secondary"
                            }`}
                          >
                            {isExpired ? "Expired · " : ""}
                            {new Date(coupon.expires_at).toLocaleDateString(
                              "en-BD",
                              {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              }
                            )}
                          </span>
                        ) : (
                          <span className="text-slate-400">No expiry</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(coupon)}
                          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                            coupon.is_active ? "bg-sky-primary" : "bg-slate-300"
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                              coupon.is_active ? "translate-x-4" : "translate-x-1"
                            }`}
                          />
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(coupon)}
                            className="rounded-lg border border-card-border p-1.5 text-ink-secondary hover:border-sky-primary hover:bg-sky-soft hover:text-sky-dark"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(coupon)}
                            className="rounded-lg border border-card-border p-1.5 text-red-500 hover:border-red-300 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Coupon Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="my-6 w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-card-border px-5 py-4">
              <h2 className="text-base font-bold text-ink-primary">
                {editing ? "Edit Coupon" : "Create Promo Coupon"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Coupon Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.code}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        code: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="MANDI10"
                    className="input-field font-mono font-bold uppercase"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Discount Type *
                  </label>
                  <select
                    value={form.discount_type}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        discount_type: e.target.value as DiscountType,
                      }))
                    }
                    className="input-field"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (৳ BDT)</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Value ({form.discount_type === "percentage" ? "%" : "৳"}) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.discount_value}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        discount_value: e.target.value,
                      }))
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Min Order (৳)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.min_order_amount}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        min_order_amount: e.target.value,
                      }))
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Max Cap (৳)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.max_discount_amount}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        max_discount_amount: e.target.value,
                      }))
                    }
                    placeholder="Optional"
                    className="input-field"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Usage Limit
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={form.usage_limit}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        usage_limit: e.target.value,
                      }))
                    }
                    placeholder="Unlimited if blank"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Expires At
                  </label>
                  <input
                    type="datetime-local"
                    value={form.expires_at}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        expires_at: e.target.value,
                      }))
                    }
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  Description
                </label>
                <input
                  type="text"
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="e.g., 10% off on orders above ৳500"
                  className="input-field"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-primary">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, is_active: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-sky-primary focus:ring-sky-primary"
                />
                Coupon is active
              </label>

              <div className="flex justify-end gap-2 border-t border-card-border pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-card-border px-4 py-2 text-xs font-semibold text-ink-secondary hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-sky">
                  {saving ? "Saving..." : editing ? "Update Coupon" : "Create Coupon"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
