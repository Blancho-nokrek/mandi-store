import React from "react";
import type { Metadata } from "next";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { FALLBACK_CATEGORIES, FALLBACK_PRODUCTS } from "@/lib/fallback-data";
import type { Category, Product } from "@/types/database";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { ProductCatalogClient } from "@/components/product/ProductCatalogClient";

export const metadata: Metadata = {
  title: "Shop All Products",
  description:
    "Browse authentic electronics, fashion, groceries, and flash deals at Mandi Store Bangladesh.",
};

export const revalidate = 60;

interface ProductsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function getStringParam(
  value: string | string[] | undefined
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

async function loadCatalogData(): Promise<{
  products: Product[];
  categories: Category[];
}> {
  if (!isSupabaseConfigured()) {
    return { products: FALLBACK_PRODUCTS, categories: FALLBACK_CATEGORIES };
  }

  try {
    const supabase = await createClient();
    const [productsRes, categoriesRes] = await Promise.all([
      supabase
        .from("products")
        .select("*, category:categories(*)")
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("categories")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
    ]);

    const products =
      !productsRes.error && productsRes.data && productsRes.data.length > 0
        ? (productsRes.data as Product[])
        : FALLBACK_PRODUCTS;

    const categories =
      !categoriesRes.error &&
      categoriesRes.data &&
      categoriesRes.data.length > 0
        ? (categoriesRes.data as Category[])
        : FALLBACK_CATEGORIES;

    return { products, categories };
  } catch {
    return { products: FALLBACK_PRODUCTS, categories: FALLBACK_CATEGORIES };
  }
}

export default async function ProductsPage({
  searchParams,
}: ProductsPageProps) {
  const params = await searchParams;
  const { products, categories } = await loadCatalogData();

  const initialQuery = getStringParam(params.q) ?? "";
  const initialCategorySlug = getStringParam(params.category) ?? "";
  const initialFlashOnly = getStringParam(params.flash) === "true";
  const initialFreeDelivery = getStringParam(params.freeDelivery) === "true";
  const initialSort = getStringParam(params.sort);

  return (
    <StorefrontShell>
      <ProductCatalogClient
        products={products}
        categories={categories}
        initialQuery={initialQuery}
        initialCategorySlug={initialCategorySlug}
        initialFlashOnly={initialFlashOnly}
        initialFreeDelivery={initialFreeDelivery}
        initialSort={initialSort}
      />
    </StorefrontShell>
  );
}
