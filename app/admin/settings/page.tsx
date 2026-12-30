"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Save,
  Smartphone,
  Truck,
  Headphones,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import type { StoreSettingsMap } from "@/types/database";
import { DEFAULT_STORE_SETTINGS } from "@/lib/constants";
import { useToast } from "@/components/providers/ToastProvider";

export default function AdminSettingsPage() {
  const { success, error: showError } = useToast();
  const [settings, setSettings] = useState<StoreSettingsMap>(
    DEFAULT_STORE_SETTINGS
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/settings");
      const json = (await res.json()) as {
        settings?: StoreSettingsMap;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "Failed to load settings");
      }
      if (json.settings) {
        setSettings(json.settings);
      }
    } catch (err) {
      showError(
        "Could not load settings",
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const json = (await res.json()) as {
        settings?: StoreSettingsMap;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "Failed to save settings");
      }
      if (json.settings) {
        setSettings(json.settings);
      }
      success(
        "Store settings saved",
        "MFS numbers, delivery fees, and contact details are now live."
      );
    } catch (err) {
      showError(
        "Save failed",
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mandi-card flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-sky-primary" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="max-w-4xl space-y-6">
      {/* Bangladesh MFS Payment Numbers */}
      <div className="mandi-card p-5 sm:p-6">
        <div className="flex items-center gap-2.5 border-b border-card-border pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-soft text-sky-dark">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-ink-primary">
              Bangladesh Mobile Financial Services (MFS)
            </h2>
            <p className="text-xs text-ink-secondary">
              Displayed at checkout for Send Money / Payment TrxID verification
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">
              bKash Number
            </label>
            <input
              type="text"
              value={settings.bkash_number}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  bkash_number: e.target.value,
                }))
              }
              placeholder="017XX-XXXXXX"
              className="input-field font-mono"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">
              Nagad Number
            </label>
            <input
              type="text"
              value={settings.nagad_number}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  nagad_number: e.target.value,
                }))
              }
              placeholder="017XX-XXXXXX"
              className="input-field font-mono"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">
              Rocket Number
            </label>
            <input
              type="text"
              value={settings.rocket_number}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  rocket_number: e.target.value,
                }))
              }
              placeholder="017XX-XXXXXX"
              className="input-field font-mono"
            />
          </div>
        </div>
      </div>

      {/* Delivery Charges */}
      <div className="mandi-card p-5 sm:p-6">
        <div className="flex items-center gap-2.5 border-b border-card-border pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <Truck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-ink-primary">
              Delivery Charges &amp; Free Shipping (BDT ৳)
            </h2>
            <p className="text-xs text-ink-secondary">
              Automatically applied based on customer district during checkout
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">
              Inside Dhaka Fee (৳)
            </label>
            <input
              type="number"
              min="0"
              value={settings.delivery_fee_inside_dhaka}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  delivery_fee_inside_dhaka: Number(e.target.value) || 0,
                }))
              }
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">
              Outside Dhaka Fee (৳)
            </label>
            <input
              type="number"
              min="0"
              value={settings.delivery_fee_outside_dhaka}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  delivery_fee_outside_dhaka: Number(e.target.value) || 0,
                }))
              }
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">
              Free Delivery Threshold (৳)
            </label>
            <input
              type="number"
              min="0"
              value={settings.free_delivery_threshold}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  free_delivery_threshold: Number(e.target.value) || 0,
                }))
              }
              className="input-field"
            />
          </div>
        </div>
      </div>

      {/* Store Support & Contact */}
      <div className="mandi-card p-5 sm:p-6">
        <div className="flex items-center gap-2.5 border-b border-card-border pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <Headphones className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-ink-primary">
              Store Contact &amp; Support Details
            </h2>
            <p className="text-xs text-ink-secondary">
              Shown in footer, WhatsApp button, and printed customer invoices
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">
              WhatsApp Number
            </label>
            <input
              type="text"
              value={settings.whatsapp_number}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  whatsapp_number: e.target.value,
                }))
              }
              placeholder="+88017XXXXXXXX"
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">
              Support Phone
            </label>
            <input
              type="text"
              value={settings.support_phone}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  support_phone: e.target.value,
                }))
              }
              placeholder="+880 9612-000111"
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">
              Support Email
            </label>
            <input
              type="email"
              value={settings.support_email}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  support_email: e.target.value,
                }))
              }
              placeholder="support@mandistore.com.bd"
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-primary">
              Facebook Page URL
            </label>
            <input
              type="url"
              value={settings.facebook_url}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  facebook_url: e.target.value,
                }))
              }
              placeholder="https://facebook.com/mandistorebd"
              className="input-field"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-ink-primary">
              Store Physical Address
            </label>
            <textarea
              rows={2}
              value={settings.store_address}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  store_address: e.target.value,
                }))
              }
              className="input-field"
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-card-border bg-white p-4">
        <p className="flex items-center gap-1.5 text-xs text-ink-secondary">
          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          Changes sync immediately to storefront checkout &amp; invoices.
        </p>
        <button type="submit" disabled={saving} className="btn-sky">
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              Save Settings
            </>
          )}
        </button>
      </div>
    </form>
  );
}
