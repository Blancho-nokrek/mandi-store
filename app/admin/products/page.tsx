"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Upload,
  X,
  Zap,
  Package,
  Star,
  Link as LinkIcon,
  Layers,
  Loader2,
} from "lucide-react";
import type {
  Category,
  Product,
  ProductVariant,
  ProductVariantOption,
} from "@/types/database";
import { formatBDT } from "@/lib/constants";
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

function toDateTimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

interface ProductFormState {
  name: string;
  slug: string;
  category_id: string;
  brand: string;
  sku: string;
  price: string;
  discount_price: string;
  stock: string;
  short_description: string;
  description: string;
  images: string[];
  variants: ProductVariant[];
  is_flash_sale: boolean;
  flash_sale_ends_at: string;
  is_featured: boolean;
  is_active: boolean;
}

const EMPTY_FORM: ProductFormState = {
  name: "",
  slug: "",
  category_id: "",
  brand: "",
  sku: "",
  price: "",
  discount_price: "",
  stock: "10",
  short_description: "",
  description: "",
  images: [],
  variants: [],
  is_flash_sale: false,
  flash_sale_ends_at: "",
  is_featured: false,
  is_active: true,
};

export default function AdminProductsPage() {
  const { success, error: showError } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadData = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const [prodRes, catRes] = await Promise.all([
        supabase
          .from("products")
          .select("*, category:categories(id, name, slug)")
          .order("created_at", { ascending: false }),
        supabase
          .from("categories")
          .select("*")
          .order("sort_order", { ascending: true }),
      ]);

      if (prodRes.error) throw prodRes.error;
      if (catRes.error) throw catRes.error;

      setProducts((prodRes.data as Product[] | null) ?? []);
      setCategories((catRes.data as Category[] | null) ?? []);
    } catch (err) {
      showError(
        "Failed to load products",
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Auto-open Add Product modal when navigated via /admin/products?new=1
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      setEditingProduct(null);
      setForm(EMPTY_FORM);
      setSlugTouched(false);
      setImageUrlInput("");
      setModalOpen(true);
    }
  }, []);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== "all" && p.category_id !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.sku ?? "").toLowerCase().includes(q) ||
        (p.brand ?? "").toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter]);

  const openCreateModal = () => {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setSlugTouched(false);
    setImageUrlInput("");
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      slug: product.slug,
      category_id: product.category_id ?? "",
      brand: product.brand ?? "",
      sku: product.sku ?? "",
      price: String(product.price),
      discount_price:
        product.discount_price !== null && product.discount_price !== undefined
          ? String(product.discount_price)
          : "",
      stock: String(product.stock),
      short_description: product.short_description ?? "",
      description: product.description ?? "",
      images: Array.isArray(product.images) ? product.images : [],
      variants: Array.isArray(product.variants) ? product.variants : [],
      is_flash_sale: Boolean(product.is_flash_sale),
      flash_sale_ends_at: toDateTimeLocal(product.flash_sale_ends_at),
      is_featured: Boolean(product.is_featured),
      is_active: Boolean(product.is_active),
    });
    setSlugTouched(true);
    setImageUrlInput("");
    setModalOpen(true);
  };

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (!isSupabaseConfigured()) {
      showError("Supabase not configured");
      return;
    }

    setUploading(true);
    try {
      const supabase = createClient();
      const uploadedUrls: string[] = [];

      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) {
          showError("Skipped non-image file", file.name);
          continue;
        }
        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `products/${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}.${ext}`;

        const { error: uploadErr } = await supabase.storage
          .from("product-images")
          .upload(path, file, { cacheControl: "3600", upsert: false });

        if (uploadErr) throw uploadErr;

        const {
          data: { publicUrl },
        } = supabase.storage.from("product-images").getPublicUrl(path);

        uploadedUrls.push(publicUrl);
      }

      if (uploadedUrls.length > 0) {
        setForm((prev) => ({
          ...prev,
          images: [...prev.images, ...uploadedUrls],
        }));
        success(
          `Uploaded ${uploadedUrls.length} image${uploadedUrls.length > 1 ? "s" : ""}`
        );
      }
    } catch (err) {
      showError(
        "Image upload failed",
        err instanceof Error
          ? err.message
          : "Ensure 'product-images' bucket exists in Supabase Storage"
      );
    } finally {
      setUploading(false);
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    setForm((prev) => ({ ...prev, images: [...prev.images, trimmed] }));
    setImageUrlInput("");
  };

  const removeImage = (index: number) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  // Variants Builder helpers
  const addVariantGroup = () => {
    setForm((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          name: "",
          options: [{ label: "", value: "" }],
        },
      ],
    }));
  };

  const updateVariantGroupName = (groupIdx: number, name: string) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v, i) =>
        i === groupIdx ? { ...v, name } : v
      ),
    }));
  };

  const removeVariantGroup = (groupIdx: number) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== groupIdx),
    }));
  };

  const addVariantOption = (groupIdx: number) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v, i) =>
        i === groupIdx
          ? { ...v, options: [...v.options, { label: "", value: "" }] }
          : v
      ),
    }));
  };

  const updateVariantOption = (
    groupIdx: number,
    optIdx: number,
    field: keyof ProductVariantOption,
    rawValue: string
  ) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v, i) => {
        if (i !== groupIdx) return v;
        return {
          ...v,
          options: v.options.map((opt, j) => {
            if (j !== optIdx) return opt;
            if (field === "price_delta") {
              const num = rawValue === "" ? undefined : Number(rawValue);
              return { ...opt, price_delta: num };
            }
            if (field === "label") {
              return { ...opt, label: rawValue, value: opt.value || rawValue };
            }
            return { ...opt, [field]: rawValue };
          }),
        };
      }),
    }));
  };

  const removeVariantOption = (groupIdx: number, optIdx: number) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v, i) =>
        i === groupIdx
          ? { ...v, options: v.options.filter((_, j) => j !== optIdx) }
          : v
      ),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured()) return;

    const priceNum = Number(form.price);
    const discountNum =
      form.discount_price.trim() !== "" ? Number(form.discount_price) : null;
    const stockNum = Number(form.stock);

    if (!form.name.trim()) {
      showError("Product name is required");
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      showError("Please enter a valid price in BDT");
      return;
    }
    if (discountNum !== null && (discountNum <= 0 || discountNum >= priceNum)) {
      showError("Discount price must be greater than 0 and less than regular price");
      return;
    }

    const cleanedVariants: ProductVariant[] = form.variants
      .map((v) => ({
        name: v.name.trim(),
        options: v.options
          .filter((o) => o.label.trim() !== "")
          .map((o) => ({
            label: o.label.trim(),
            value: (o.value || o.label).trim(),
            ...(o.hex?.trim() ? { hex: o.hex.trim() } : {}),
            ...(o.price_delta !== undefined && Number.isFinite(o.price_delta)
              ? { price_delta: o.price_delta }
              : {}),
          })),
      }))
      .filter((v) => v.name !== "" && v.options.length > 0);

    const payload = {
      name: form.name.trim(),
      slug: (form.slug.trim() || slugify(form.name)).toLowerCase(),
      category_id: form.category_id || null,
      brand: form.brand.trim() || null,
      sku: form.sku.trim() || null,
      price: priceNum,
      discount_price: discountNum,
      stock: Number.isFinite(stockNum) && stockNum >= 0 ? Math.floor(stockNum) : 0,
      short_description: form.short_description.trim() || null,
      description: form.description.trim() || null,
      images: form.images,
      variants: cleanedVariants,
      is_flash_sale: form.is_flash_sale,
      flash_sale_ends_at:
        form.is_flash_sale && form.flash_sale_ends_at
          ? new Date(form.flash_sale_ends_at).toISOString()
          : null,
      is_featured: form.is_featured,
      is_active: form.is_active,
    };

    setSaving(true);
    try {
      const supabase = createClient();
      if (editingProduct) {
        const { error: updateErr } = await supabase
          .from("products")
          .update(payload)
          .eq("id", editingProduct.id);
        if (updateErr) throw updateErr;
        success("Product updated", payload.name);
      } else {
        const { error: insertErr } = await supabase
          .from("products")
          .insert(payload);
        if (insertErr) throw insertErr;
        success("Product created", payload.name);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showError(
        "Failed to save product",
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (product: Product) => {
    try {
      const supabase = createClient();
      const { error: err } = await supabase
        .from("products")
        .update({ is_active: !product.is_active })
        .eq("id", product.id);
      if (err) throw err;
      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id ? { ...p, is_active: !p.is_active } : p
        )
      );
      success(
        product.is_active ? "Product hidden" : "Product activated",
        product.name
      );
    } catch (err) {
      showError(
        "Status update failed",
        err instanceof Error ? err.message : "Unknown error"
      );
    }
  };

  const handleDelete = async (product: Product) => {
    if (!window.confirm(`Delete "${product.name}"? This cannot be undone.`)) {
      return;
    }
    try {
      const supabase = createClient();
      const { error: err } = await supabase
        .from("products")
        .delete()
        .eq("id", product.id);
      if (err) throw err;
      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      success("Product deleted", product.name);
    } catch (err) {
      showError(
        "Delete failed",
        err instanceof Error ? err.message : "Unknown error"
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="mandi-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, SKU, brand..."
              className="input-field pl-9"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="input-field sm:w-48"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <button type="button" onClick={openCreateModal} className="btn-sky">
          <Plus className="h-4 w-4" />
          Add Product
        </button>
      </div>

      {/* Product Table */}
      <div className="mandi-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-card-border bg-slate-50 text-ink-secondary">
                <th className="px-4 py-3 font-semibold">Product</th>
                <th className="px-4 py-3 font-semibold">SKU / Category</th>
                <th className="px-4 py-3 font-semibold">Price (BDT)</th>
                <th className="px-4 py-3 font-semibold">Stock</th>
                <th className="px-4 py-3 font-semibold">Badges</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-card-border">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-ink-secondary">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-sky-primary" />
                    <p className="mt-2">Loading products...</p>
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-ink-secondary">
                    <Package className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 font-semibold text-ink-primary">
                      No products found
                    </p>
                    <p className="mt-0.5 text-xs">
                      Add your first product or adjust your search filter.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-card-border bg-slate-100">
                          {product.images?.[0] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={product.images[0]}
                              alt={product.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-slate-400">
                              <Package className="h-5 w-5" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 max-w-[220px]">
                          <p className="truncate font-semibold text-ink-primary">
                            {product.name}
                          </p>
                          <p className="truncate text-[11px] text-ink-secondary">
                            {product.brand || product.slug}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-mono text-[11px] font-semibold text-ink-primary">
                        {product.sku || "—"}
                      </p>
                      <p className="text-[11px] text-ink-secondary">
                        {product.category?.name || "Uncategorized"}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {product.discount_price ? (
                        <div>
                          <p className="font-bold text-sky-dark">
                            {formatBDT(product.discount_price)}
                          </p>
                          <p className="text-[11px] text-slate-400 line-through">
                            {formatBDT(product.price)}
                          </p>
                        </div>
                      ) : (
                        <p className="font-bold text-ink-primary">
                          {formatBDT(product.price)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          product.stock === 0
                            ? "bg-red-100 text-red-700"
                            : product.stock <= 5
                            ? "bg-orange-100 text-orange-700"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {product.stock === 0 ? "Out of stock" : `${product.stock} in stock`}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {product.is_flash_sale && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-flash-accent">
                            <Zap className="h-3 w-3" />
                            Flash Sale
                          </span>
                        )}
                        {product.is_featured && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-soft px-2 py-0.5 text-[10px] font-bold text-sky-dark">
                            <Star className="h-3 w-3" />
                            Featured
                          </span>
                        )}
                        {!product.is_flash_sale && !product.is_featured && (
                          <span className="text-slate-400">—</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(product)}
                        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                          product.is_active ? "bg-sky-primary" : "bg-slate-300"
                        }`}
                        aria-label="Toggle product active status"
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            product.is_active ? "translate-x-4" : "translate-x-1"
                          }`}
                        />
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(product)}
                          className="rounded-lg border border-card-border p-1.5 text-ink-secondary hover:border-sky-primary hover:bg-sky-soft hover:text-sky-dark"
                          aria-label="Edit product"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(product)}
                          className="rounded-lg border border-card-border p-1.5 text-red-500 hover:border-red-300 hover:bg-red-50"
                          aria-label="Delete product"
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

      {/* Add / Edit Drawer Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-card-border px-6 py-4">
              <div>
                <h2 className="text-base font-bold text-ink-primary">
                  {editingProduct ? "Edit Product" : "Add New Product"}
                </h2>
                <p className="text-xs text-ink-secondary">
                  Fill in product details, images, variants, and pricing in BDT
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-ink-primary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 space-y-5 overflow-y-auto px-6 py-5"
            >
              {/* Basic Info */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        name: nextName,
                        slug: slugTouched ? prev.slug : slugify(nextName),
                      }));
                    }}
                    placeholder="e.g., Oraimo FreePods 4 ANC Earbuds"
                    className="input-field"
                  />
                </div>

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
                    placeholder="oraimo-freepods-4-anc"
                    className="input-field font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Category
                  </label>
                  <select
                    value={form.category_id}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, category_id: e.target.value }))
                    }
                    className="input-field"
                  >
                    <option value="">Select Category</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Brand
                  </label>
                  <input
                    type="text"
                    value={form.brand}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, brand: e.target.value }))
                    }
                    placeholder="e.g., Samsung, Aarong, Oraimo"
                    className="input-field"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    SKU
                  </label>
                  <input
                    type="text"
                    value={form.sku}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, sku: e.target.value }))
                    }
                    placeholder="MS-ELEC-001"
                    className="input-field font-mono text-xs"
                  />
                </div>
              </div>

              {/* Pricing & Stock */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Regular Price (৳ BDT) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={form.price}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, price: e.target.value }))
                    }
                    placeholder="2490"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Discount Price (৳ BDT)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={form.discount_price}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        discount_price: e.target.value,
                      }))
                    }
                    placeholder="1990"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Stock Quantity *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.stock}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, stock: e.target.value }))
                    }
                    className="input-field"
                  />
                </div>
              </div>

              {/* Descriptions */}
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Short Description
                  </label>
                  <input
                    type="text"
                    value={form.short_description}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        short_description: e.target.value,
                      }))
                    }
                    placeholder="Quick 1-line highlight shown on product page"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-primary">
                    Full Description
                  </label>
                  <textarea
                    rows={4}
                    value={form.description}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    placeholder="Detailed specifications, warranty info, box contents..."
                    className="input-field"
                  />
                </div>
              </div>

              {/* Drag-and-Drop Multi-Image Upload */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-primary">
                  Product Images (Supabase Storage: product-images)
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
                    void handleUploadFiles(e.dataTransfer.files);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                    dragActive
                      ? "border-sky-primary bg-sky-soft/50"
                      : "border-card-border bg-slate-50 hover:border-sky-primary/70"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => void handleUploadFiles(e.target.files)}
                  />
                  {uploading ? (
                    <Loader2 className="h-6 w-6 animate-spin text-sky-primary" />
                  ) : (
                    <Upload className="h-6 w-6 text-sky-primary" />
                  )}
                  <p className="mt-2 text-xs font-semibold text-ink-primary">
                    {uploading
                      ? "Uploading to Supabase Storage..."
                      : "Drag & drop images here, or click to browse"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-secondary">
                    Supports PNG, JPG, WebP (multi-select enabled)
                  </p>
                </div>

                {/* Paste URL fallback */}
                <div className="mt-2.5 flex gap-2">
                  <div className="relative flex-1">
                    <LinkIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="url"
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      placeholder="Or paste an image URL (https://...)"
                      className="input-field py-2 pl-8 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    className="btn-sky-outline py-2 text-xs"
                  >
                    Add URL
                  </button>
                </div>

                {/* Image Previews */}
                {form.images.length > 0 && (
                  <div className="mt-3 grid grid-cols-4 gap-2.5 sm:grid-cols-5">
                    {form.images.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="group relative aspect-square overflow-hidden rounded-lg border border-card-border bg-slate-100"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={`Product ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                        {idx === 0 && (
                          <span className="absolute bottom-1 left-1 rounded bg-sky-primary/90 px-1.5 py-0.5 text-[9px] font-bold text-white">
                            MAIN
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => removeImage(idx)}
                          className="absolute right-1 top-1 rounded-full bg-slate-900/75 p-1 text-white opacity-90 hover:bg-red-600"
                          aria-label="Remove image"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Variants Builder */}
              <div className="rounded-xl border border-card-border bg-slate-50/70 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-sky-primary" />
                    <span className="text-xs font-bold text-ink-primary">
                      Product Variants (Color, Size, Storage...)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={addVariantGroup}
                    className="rounded-lg border border-sky-primary bg-white px-2.5 py-1 text-[11px] font-semibold text-sky-dark hover:bg-sky-soft"
                  >
                    + Add Group
                  </button>
                </div>

                {form.variants.length === 0 ? (
                  <p className="mt-2 text-[11px] text-ink-secondary">
                    No variants added. Click &ldquo;Add Group&rdquo; to define Color or Size
                    options.
                  </p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {form.variants.map((group, gIdx) => (
                      <div
                        key={gIdx}
                        className="rounded-lg border border-card-border bg-white p-3"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={group.name}
                            onChange={(e) =>
                              updateVariantGroupName(gIdx, e.target.value)
                            }
                            placeholder="Group Name (e.g. Color, Size)"
                            className="input-field py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => removeVariantGroup(gIdx)}
                            className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                            aria-label="Remove variant group"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="mt-2.5 space-y-2">
                          {group.options.map((opt, oIdx) => (
                            <div
                              key={oIdx}
                              className="grid grid-cols-12 items-center gap-2"
                            >
                              <input
                                type="text"
                                value={opt.label}
                                onChange={(e) =>
                                  updateVariantOption(
                                    gIdx,
                                    oIdx,
                                    "label",
                                    e.target.value
                                  )
                                }
                                placeholder="Option (e.g. Sky Blue / XL)"
                                className="input-field col-span-5 py-1.5 text-xs"
                              />
                              <input
                                type="text"
                                value={opt.hex ?? ""}
                                onChange={(e) =>
                                  updateVariantOption(
                                    gIdx,
                                    oIdx,
                                    "hex",
                                    e.target.value
                                  )
                                }
                                placeholder="#0EA5E9 (optional)"
                                className="input-field col-span-3 py-1.5 font-mono text-xs"
                              />
                              <input
                                type="number"
                                value={opt.price_delta ?? ""}
                                onChange={(e) =>
                                  updateVariantOption(
                                    gIdx,
                                    oIdx,
                                    "price_delta",
                                    e.target.value
                                  )
                                }
                                placeholder="+৳ delta"
                                className="input-field col-span-3 py-1.5 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => removeVariantOption(gIdx, oIdx)}
                                className="col-span-1 flex justify-center rounded p-1 text-slate-400 hover:text-red-500"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() => addVariantOption(gIdx)}
                            className="text-[11px] font-semibold text-sky-dark hover:underline"
                          >
                            + Add Option
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Flash Sale & Visibility Toggles */}
              <div className="space-y-3 rounded-xl border border-card-border bg-slate-50/70 p-4">
                <div className="flex flex-wrap gap-5">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-primary">
                    <input
                      type="checkbox"
                      checked={form.is_flash_sale}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          is_flash_sale: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-flash-accent focus:ring-flash-accent"
                    />
                    <Zap className="h-4 w-4 text-flash-accent" />
                    Flash Sale Deal
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-primary">
                    <input
                      type="checkbox"
                      checked={form.is_featured}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          is_featured: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-sky-primary focus:ring-sky-primary"
                    />
                    Featured Product
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-primary">
                    <input
                      type="checkbox"
                      checked={form.is_active}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          is_active: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-sky-primary focus:ring-sky-primary"
                    />
                    Active (Visible on Storefront)
                  </label>
                </div>

                {form.is_flash_sale && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-ink-primary">
                      Flash Sale Ends At
                    </label>
                    <input
                      type="datetime-local"
                      value={form.flash_sale_ends_at}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          flash_sale_ends_at: e.target.value,
                        }))
                      }
                      className="input-field max-w-xs"
                    />
                  </div>
                )}
              </div>

              {/* Footer Buttons */}
              <div className="flex items-center justify-end gap-3 border-t border-card-border pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-card-border bg-white px-4 py-2 text-xs font-semibold text-ink-secondary hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="btn-sky"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : editingProduct ? (
                    "Save Changes"
                  ) : (
                    "Create Product"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
