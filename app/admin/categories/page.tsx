"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Edit3,
  Trash2,
  X,
  FolderTree,
  Loader2,
} from "lucide-react";
import type { Category } from "@/types/database";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/ToastProvider";

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

interface CategoryFormState {
  name: string;
  slug: string;
  icon: string;
  sort_order: string;
  description: string;
  is_active: boolean;
}

const EMPTY_FORM: CategoryFormState = {
  name: "",
  slug: "",
  icon: "Package",
  sort_order: "0",
  description: "",
  is_active: true,
};

export default function AdminCategoriesPage() {
  const { success, error: showError } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState<CategoryFormState>(EMPTY_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadCategories = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("categories")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false });
      if (error) throw error;
      setCategories((data as Category[] | null) ?? []);
    } catch (err) {
      showError(
        "Failed to load categories",
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      sort_order: String(categories.length + 1),
    });
    setSlugTouched(false);
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setForm({
      name: cat.name,
      slug: cat.slug,
      icon: cat.icon ?? "",
      sort_order: String(cat.sort_order ?? 0),
      description: cat.description ?? "",
      is_active: Boolean(cat.is_active),
    });
    setSlugTouched(true);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      showError("Category name is required");
      return;
    }

    const payload = {
      name: form.name.trim(),
      slug: (form.slug.trim() || slugify(form.name)).toLowerCase(),
      icon: form.icon.trim() || null,
      sort_order: Number(form.sort_order) || 0,
      description: form.description.trim() || null,
      is_active: form.is_active,
    };

    setSaving(true);
    try {
      const supabase = createClient();
      if (editing) {
        const { error } = await supabase
          .from("categories")
          .update(payload)
          .eq("id", editing.id);
        if (error) throw error;
        success("Category updated", payload.name);
      } else {
        const { error } = await supabase.from("categories").insert(payload);
        if (error) throw error;
        success("Category created", payload.name);
      }
      setModalOpen(false);
      await loadCategories();
    } catch (err) {
      showError(
        "Failed to save category",
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (cat: Category) => {
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("categories")
        .update({ is_active: !cat.is_active })
        .eq("id", cat.id);
      if (error) throw error;
      setCategories((prev) =>
        prev.map((c) =>
          c.id === cat.id ? { ...c, is_active: !c.is_active } : c
        )
      );
      success(
        cat.is_active ? "Category deactivated" : "Category activated",
        cat.name
      );
    } catch (err) {
      showError(
        "Failed to update status",
        err instanceof Error ? err.message : "Unknown error"
      );
    }
  };

  const handleDelete = async (cat: Category) => {
    if (
      !window.confirm(
        `Delete category "${cat.name}"? Products in this category will become uncategorized.`
      )
    ) {
      return;
    }
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("categories")
        .delete()
        .eq("id", cat.id);
      if (error) throw error;
      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      success("Category deleted", cat.name);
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
            All Categories ({categories.length})
          </h2>
          <p className="text-xs text-ink-secondary">
            Manage storefront category hierarchy and icon names (Lucide icons)
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-sky">
          <Plus className="h-4 w-4" />
          Add Category
        </button>
      </div>

      <div className="mandi-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-card-border bg-slate-50 text-ink-secondary">
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Slug</th>
                <th className="px-4 py-3 font-semibold">Icon Name</th>
                <th className="px-4 py-3 font-semibold">Active</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-card-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-ink-secondary">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-sky-primary" />
                  </td>
                </tr>
              ) : categories.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-ink-secondary">
                    <FolderTree className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 font-semibold text-ink-primary">
                      No categories yet
                    </p>
                  </td>
                </tr>
              ) : (
                categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-bold text-ink-secondary">
                      #{cat.sort_order}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink-primary">{cat.name}</p>
                      {cat.description && (
                        <p className="max-w-xs truncate text-[11px] text-ink-secondary">
                          {cat.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-sky-dark">
                      {cat.slug}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-sky-soft/70 px-2 py-0.5 font-mono text-[11px] text-sky-dark">
                        {cat.icon || "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(cat)}
                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                          cat.is_active ? "bg-sky-primary" : "bg-slate-300"
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            cat.is_active ? "translate-x-4" : "translate-x-1"
                          }`}
                        />
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(cat)}
                          className="rounded-lg border border-card-border p-1.5 text-ink-secondary hover:border-sky-primary hover:bg-sky-soft hover:text-sky-dark"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(cat)}
                          className="rounded-lg border border-card-border p-1.5 text-red-500 hover:border-red-300 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Category Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-card-border px-5 py-4">
              <h2 className="text-base font-bold text-ink-primary">
                {editing ? "Edit Category" : "New Category"}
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
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => {
                    const next = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      name: next,
                      slug: slugTouched ? prev.slug : slugify(next),
                    }));
                  }}
                  placeholder="e.g., Electronics & Gadgets"
                  className="input-field"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Slug *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setForm((prev) => ({ ...prev, slug: e.target.value }));
                    }}
                    placeholder="electronics-gadgets"
                    className="input-field font-mono text-xs"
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
                      setForm((prev) => ({ ...prev, sort_order: e.target.value }))
                    }
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  Icon Name (Lucide icon)
                </label>
                <input
                  type="text"
                  value={form.icon}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, icon: e.target.value }))
                  }
                  placeholder="e.g., Smartphone, Shirt, ShoppingBasket, Home, Sparkles"
                  className="input-field font-mono text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Short description for SEO and category header"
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
                Active on storefront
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
                  {saving ? "Saving..." : editing ? "Update Category" : "Create Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
