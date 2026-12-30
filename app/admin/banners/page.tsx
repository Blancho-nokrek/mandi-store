"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Plus,
  Edit3,
  Trash2,
  X,
  Upload,
  Image as ImageIcon,
  Loader2,
  ExternalLink,
} from "lucide-react";
import type { Banner } from "@/types/database";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/ToastProvider";

interface BannerFormState {
  title: string;
  subtitle: string;
  badge_text: string;
  image_url: string;
  link_url: string;
  button_text: string;
  bg_color: string;
  sort_order: string;
  is_active: boolean;
}

const EMPTY_FORM: BannerFormState = {
  title: "",
  subtitle: "",
  badge_text: "Sky-Fast Deal",
  image_url: "",
  link_url: "/products",
  button_text: "Shop Now",
  bg_color: "#0EA5E9",
  sort_order: "0",
  is_active: true,
};

export default function AdminBannersPage() {
  const { success, error: showError } = useToast();
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Banner | null>(null);
  const [form, setForm] = useState<BannerFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadBanners = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("banners")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false });
      if (error) throw error;
      setBanners((data as Banner[] | null) ?? []);
    } catch (err) {
      showError(
        "Failed to load banners",
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    void loadBanners();
  }, [loadBanners]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, sort_order: String(banners.length + 1) });
    setModalOpen(true);
  };

  const openEdit = (banner: Banner) => {
    setEditing(banner);
    setForm({
      title: banner.title,
      subtitle: banner.subtitle ?? "",
      badge_text: banner.badge_text ?? "",
      image_url: banner.image_url,
      link_url: banner.link_url ?? "",
      button_text: banner.button_text ?? "Shop Now",
      bg_color: banner.bg_color ?? "#0EA5E9",
      sort_order: String(banner.sort_order ?? 0),
      is_active: Boolean(banner.is_active),
    });
    setModalOpen(true);
  };

  const handleUploadFile = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showError("Please upload an image file");
      return;
    }

    setUploading(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `hero/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("banners")
        .upload(path, file, { cacheControl: "3600", upsert: false });

      if (uploadErr) throw uploadErr;

      const {
        data: { publicUrl },
      } = supabase.storage.from("banners").getPublicUrl(path);

      setForm((prev) => ({ ...prev, image_url: publicUrl }));
      success("Banner image uploaded");
    } catch (err) {
      showError(
        "Banner upload failed",
        err instanceof Error
          ? err.message
          : "Ensure 'banners' bucket exists in Supabase Storage"
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      showError("Banner title is required");
      return;
    }
    if (!form.image_url.trim()) {
      showError("Please upload or paste a banner image URL");
      return;
    }

    const payload = {
      title: form.title.trim(),
      subtitle: form.subtitle.trim() || null,
      badge_text: form.badge_text.trim() || null,
      image_url: form.image_url.trim(),
      link_url: form.link_url.trim() || null,
      button_text: form.button_text.trim() || "Shop Now",
      bg_color: form.bg_color.trim() || "#0EA5E9",
      sort_order: Number(form.sort_order) || 0,
      is_active: form.is_active,
    };

    setSaving(true);
    try {
      const supabase = createClient();
      if (editing) {
        const { error } = await supabase
          .from("banners")
          .update(payload)
          .eq("id", editing.id);
        if (error) throw error;
        success("Banner updated", payload.title);
      } else {
        const { error } = await supabase.from("banners").insert(payload);
        if (error) throw error;
        success("Banner created", payload.title);
      }
      setModalOpen(false);
      await loadBanners();
    } catch (err) {
      showError(
        "Failed to save banner",
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (banner: Banner) => {
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("banners")
        .update({ is_active: !banner.is_active })
        .eq("id", banner.id);
      if (error) throw error;
      setBanners((prev) =>
        prev.map((b) =>
          b.id === banner.id ? { ...b, is_active: !b.is_active } : b
        )
      );
      success(banner.is_active ? "Banner hidden" : "Banner activated");
    } catch (err) {
      showError(
        "Status update failed",
        err instanceof Error ? err.message : "Unknown error"
      );
    }
  };

  const handleDelete = async (banner: Banner) => {
    if (!window.confirm(`Delete banner "${banner.title}"?`)) return;
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("banners")
        .delete()
        .eq("id", banner.id);
      if (error) throw error;
      setBanners((prev) => prev.filter((b) => b.id !== banner.id));
      success("Banner deleted");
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
            Homepage Hero Banners ({banners.length})
          </h2>
          <p className="text-xs text-ink-secondary">
            Manage Sky Blue promotional hero sliders uploaded to Supabase Storage
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-sky">
          <Plus className="h-4 w-4" />
          Add Banner
        </button>
      </div>

      {loading ? (
        <div className="mandi-card flex items-center justify-center py-14">
          <Loader2 className="h-6 w-6 animate-spin text-sky-primary" />
        </div>
      ) : banners.length === 0 ? (
        <div className="mandi-card flex flex-col items-center justify-center py-14 text-center">
          <ImageIcon className="h-10 w-10 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-ink-primary">
            No hero banners configured
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Add your first Sky Blue promotional banner for the storefront homepage.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {banners.map((banner) => (
            <div
              key={banner.id}
              className="mandi-card overflow-hidden transition-shadow hover:shadow-card-hover"
            >
              <div className="relative h-44 w-full bg-gradient-to-r from-sky-primary to-sky-dark">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={banner.image_url}
                  alt={banner.title}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent" />
                <div className="absolute left-3 top-3 flex items-center gap-1.5">
                  <span className="rounded-full bg-slate-900/70 px-2.5 py-0.5 font-mono text-[10px] font-bold text-white">
                    #{banner.sort_order}
                  </span>
                  {banner.badge_text && (
                    <span className="rounded-full bg-sky-primary px-2.5 py-0.5 text-[10px] font-bold text-white">
                      {banner.badge_text}
                    </span>
                  )}
                </div>
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <h3 className="truncate text-base font-bold">{banner.title}</h3>
                  {banner.subtitle && (
                    <p className="truncate text-xs text-sky-100">
                      {banner.subtitle}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between px-4 py-3 text-xs">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleToggleActive(banner)}
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                      banner.is_active ? "bg-sky-primary" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                        banner.is_active ? "translate-x-4" : "translate-x-1"
                      }`}
                    />
                  </button>
                  <span className="font-medium text-ink-secondary">
                    {banner.is_active ? "Active" : "Hidden"}
                  </span>
                  {banner.link_url && (
                    <span className="hidden items-center gap-1 text-[11px] text-sky-dark sm:inline-flex">
                      <ExternalLink className="h-3 w-3" />
                      {banner.link_url}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(banner)}
                    className="rounded-lg border border-card-border p-1.5 text-ink-secondary hover:border-sky-primary hover:bg-sky-soft hover:text-sky-dark"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(banner)}
                    className="rounded-lg border border-card-border p-1.5 text-red-500 hover:border-red-300 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Banner Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="my-6 w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-card-border px-5 py-4">
              <h2 className="text-base font-bold text-ink-primary">
                {editing ? "Edit Hero Banner" : "Add Hero Banner"}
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
              {/* Drag & Drop Image Upload */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-primary">
                  Banner Image (Supabase Storage: banners) *
                </label>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    void handleUploadFile(e.dataTransfer.files);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                    dragActive
                      ? "border-sky-primary bg-sky-soft/50"
                      : "border-card-border bg-slate-50 hover:border-sky-primary"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleUploadFile(e.target.files)}
                  />
                  {uploading ? (
                    <Loader2 className="h-6 w-6 animate-spin text-sky-primary" />
                  ) : (
                    <Upload className="h-6 w-6 text-sky-primary" />
                  )}
                  <p className="mt-1.5 text-xs font-semibold text-ink-primary">
                    {uploading
                      ? "Uploading banner..."
                      : "Drag & drop banner image, or click to upload"}
                  </p>
                </div>

                <input
                  type="url"
                  value={form.image_url}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, image_url: e.target.value }))
                  }
                  placeholder="Or paste banner image URL (https://...)"
                  className="input-field mt-2 text-xs"
                />

                {form.image_url && (
                  <div className="mt-2 h-28 overflow-hidden rounded-lg border border-card-border">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={form.image_url}
                      alt="Preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, title: e.target.value }))
                    }
                    placeholder="Mega Eid & Gadget Sale — Up to 45% Off"
                    className="input-field"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Subtitle
                  </label>
                  <input
                    type="text"
                    value={form.subtitle}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, subtitle: e.target.value }))
                    }
                    placeholder="Fast nationwide delivery with bKash, Nagad & COD"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Badge Text
                  </label>
                  <input
                    type="text"
                    value={form.badge_text}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        badge_text: e.target.value,
                      }))
                    }
                    placeholder="Flash Sale"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Button Text
                  </label>
                  <input
                    type="text"
                    value={form.button_text}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        button_text: e.target.value,
                      }))
                    }
                    placeholder="Shop Now"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Link URL
                  </label>
                  <input
                    type="text"
                    value={form.link_url}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, link_url: e.target.value }))
                    }
                    placeholder="/products?flash=true"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={form.sort_order}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        sort_order: e.target.value,
                      }))
                    }
                    className="input-field"
                  />
                </div>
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
                Active on homepage
              </label>

              <div className="flex justify-end gap-2 border-t border-card-border pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-card-border px-4 py-2 text-xs font-semibold text-ink-secondary hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="btn-sky"
                >
                  {saving ? "Saving..." : editing ? "Update Banner" : "Create Banner"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
