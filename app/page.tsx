import React from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  FALLBACK_BANNERS,
  FALLBACK_CATEGORIES,
  FALLBACK_PRODUCTS,
} from "@/lib/fallback-data";
import type { Banner, Category, Product } from "@/types/database";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { HeroSection } from "@/components/home/HeroSection";
import { QuickIconStrip } from "@/components/home/QuickIconStrip";
import { FlashSaleSection } from "@/components/home/FlashSaleSection";
import { JustForYouGrid } from "@/components/home/JustForYouGrid";

export const revalidate = 60;

async function getHomepageData(): Promise<{
  categories: Category[];
  banners: Banner[];
  flashProducts: Product[];
  allProducts: Product[];
}> {
  if (!isSupabaseConfigured()) {
    return {
      categories: FALLBACK_CATEGORIES,
      banners: FALLBACK_BANNERS,
      flashProducts: FALLBACK_PRODUCTS.filter((p) => p.is_flash_sale),
      allProducts: FALLBACK_PRODUCTS,
    };
  }

  try {
    const supabase = await createClient();

    const [categoriesRes, bannersRes, productsRes] = await Promise.all([
      supabase
        .from("categories")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("banners")
        .select("*")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("products")
        .select("*, category:categories(*)")
        .eq("is_active", true)
        .order("is_featured", { ascending: false })
        .order("sold_count", { ascending: false })
        .limit(24),
    ]);

    const categories =
      !categoriesRes.error && categoriesRes.data && categoriesRes.data.length > 0
        ? (categoriesRes.data as Category[])
        : FALLBACK_CATEGORIES;

    const banners =
      !bannersRes.error && bannersRes.data && bannersRes.data.length > 0
        ? (bannersRes.data as Banner[])
        : FALLBACK_BANNERS;

    const allProducts =
      !productsRes.error && productsRes.data && productsRes.data.length > 0
        ? (productsRes.data as Product[])
        : FALLBACK_PRODUCTS;

    const flashFromDb = allProducts.filter((p) => p.is_flash_sale);
    const flashProducts =
      flashFromDb.length > 0
        ? flashFromDb
        : allProducts.filter(
            (p) => p.discount_price && p.discount_price < p.price
          );

    return {
      categories,
      banners,
      flashProducts:
        flashProducts.length > 0 ? flashProducts : allProducts.slice(0, 6),
      allProducts,
    };
  } catch {
    return {
      categories: FALLBACK_CATEGORIES,
      banners: FALLBACK_BANNERS,
      flashProducts: FALLBACK_PRODUCTS.filter((p) => p.is_flash_sale),
      allProducts: FALLBACK_PRODUCTS,
    };
  }
}

export default async function HomePage() {
  const { categories, banners, flashProducts, allProducts } =
    await getHomepageData();

  return (
    <StorefrontShell>
      <HeroSection categories={categories} banners={banners} />
      <QuickIconStrip />
      <FlashSaleSection products={flashProducts} />
      <JustForYouGrid products={allProducts} />
    </StorefrontShell>
  );
}
