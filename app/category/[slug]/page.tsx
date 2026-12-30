import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  FALLBACK_CATEGORIES,
  FALLBACK_PRODUCTS,
  findCategoryBySlugOrAlias,
  getCandidateCategorySlugs,
} from "@/lib/fallback-data";
import type { Category, Product } from "@/types/database";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { ProductCatalogClient } from "@/components/product/ProductCatalogClient";

export const dynamic = "force-dynamic";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function getStringParam(
  value: string | string[] | undefined
): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

async function loadCategoryData(slug: string): Promise<{
  category: Category | null;
  categories: Category[];
  products: Product[];
}> {
  const candidateSlugs = getCandidateCategorySlugs(slug);

  if (!isSupabaseConfigured()) {
    const category = findCategoryBySlugOrAlias(FALLBACK_CATEGORIES, slug);
    const products = category
      ? FALLBACK_PRODUCTS.filter(
          (p) =>
            candidateSlugs.includes((p.category?.slug ?? "").toLowerCase()) ||
            p.category_id === category.id
        )
      : [];
    return {
      category,
      categories: FALLBACK_CATEGORIES,
      products,
    };
  }

  try {
    const supabase = await createClient();
    const [catRes, allCatsRes] = await Promise.all([
      supabase
        .from("categories")
        .select("*")
        .in("slug", candidateSlugs)
        .eq("is_active", true)
        .limit(1)
        .maybeSingle(),
      supabase
        .from("categories")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
    ]);

    const hasDbCategories =
      !allCatsRes.error && Boolean(allCatsRes.data && allCatsRes.data.length > 0);
    const categories = hasDbCategories
      ? (allCatsRes.data as Category[])
      : FALLBACK_CATEGORIES;

    const category =
      !catRes.error && catRes.data
        ? (catRes.data as Category)
        : !hasDbCategories
        ? findCategoryBySlugOrAlias(FALLBACK_CATEGORIES, slug)
        : findCategoryBySlugOrAlias(categories, slug);

    if (!category) {
      return { category: null, categories, products: [] };
    }

    const { data: prodData, error: prodError } = await supabase
      .from("products")
      .select("*, category:categories(*)")
      .eq("is_active", true)
      .eq("category_id", category.id)
      .order("sold_count", { ascending: false })
      .limit(100);

    const fallbackMatches = FALLBACK_PRODUCTS.filter(
      (p) =>
        candidateSlugs.includes((p.category?.slug ?? "").toLowerCase()) ||
        p.category?.slug === category.slug ||
        p.category_id === category.id
    );

    const products =
      !prodError && prodData && prodData.length > 0
        ? (prodData as Product[])
        : !hasDbCategories
        ? fallbackMatches
        : [];

    return { category, categories, products };
  } catch {
    const category = findCategoryBySlugOrAlias(FALLBACK_CATEGORIES, slug);
    const products = category
      ? FALLBACK_PRODUCTS.filter(
          (p) =>
            candidateSlugs.includes((p.category?.slug ?? "").toLowerCase()) ||
            p.category_id === category.id
        )
      : [];
    return { category, categories: FALLBACK_CATEGORIES, products };
  }
}

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { category } = await loadCategoryData(slug);
  if (!category) {
    return { title: "Category Not Found" };
  }
  return {
    title: category.name,
    description:
      category.description ||
      `Shop ${category.name} online in Bangladesh at Mandi Store with Cash on Delivery, bKash, Nagad & Rocket.`,
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: CategoryPageProps) {
  const [{ slug }, queryParams] = await Promise.all([params, searchParams]);
  const { category, categories, products } = await loadCategoryData(slug);

  if (!category) {
    notFound();
  }

  return (
    <StorefrontShell>
      <ProductCatalogClient
        products={products}
        categories={categories}
        lockedCategory={category}
        initialQuery={getStringParam(queryParams.q) ?? ""}
        initialFlashOnly={getStringParam(queryParams.flash) === "true"}
        initialFreeDelivery={
          getStringParam(queryParams.freeDelivery) === "true"
        }
        initialSort={getStringParam(queryParams.sort)}
      />
    </StorefrontShell>
  );
}
