import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { FALLBACK_PRODUCTS, FALLBACK_REVIEWS } from "@/lib/fallback-data";
import type { Product, Review } from "@/types/database";
import { StorefrontShell } from "@/components/layout/StorefrontShell";
import { ProductDetailClient } from "@/components/product/ProductDetailClient";
import { formatBDT, getEffectivePrice } from "@/lib/constants";

export const revalidate = 60;

interface ProductDetailPageProps {
  params: Promise<{ slug: string }>;
}

async function loadProductDetail(slug: string): Promise<{
  product: Product | null;
  reviews: Review[];
  relatedProducts: Product[];
}> {
  const fallbackMatch = FALLBACK_PRODUCTS.find((p) => p.slug === slug) ?? null;

  if (!isSupabaseConfigured()) {
    if (!fallbackMatch) {
      return { product: null, reviews: [], relatedProducts: [] };
    }
    const related = FALLBACK_PRODUCTS.filter(
      (p) => p.id !== fallbackMatch.id
    ).slice(0, 6);
    const reviews = FALLBACK_REVIEWS.map((r) => ({
      ...r,
      product_id: fallbackMatch.id,
    }));
    return { product: fallbackMatch, reviews, relatedProducts: related };
  }

  try {
    const supabase = await createClient();
    const { data: productData, error: productError } = await supabase
      .from("products")
      .select("*, category:categories(*)")
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle();

    const product =
      !productError && productData
        ? (productData as Product)
        : fallbackMatch;

    if (!product) {
      return { product: null, reviews: [], relatedProducts: [] };
    }

    const [reviewsRes, relatedRes] = await Promise.all([
      supabase
        .from("reviews")
        .select("*, profile:profiles(full_name, avatar_url)")
        .eq("product_id", product.id)
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("products")
        .select("*, category:categories(*)")
        .eq("is_active", true)
        .neq("id", product.id)
        .limit(6),
    ]);

    const reviews =
      !reviewsRes.error && reviewsRes.data && reviewsRes.data.length > 0
        ? (reviewsRes.data as Review[])
        : fallbackMatch
        ? FALLBACK_REVIEWS.map((r) => ({ ...r, product_id: product.id }))
        : [];

    const relatedProducts =
      !relatedRes.error && relatedRes.data && relatedRes.data.length > 0
        ? (relatedRes.data as Product[])
        : FALLBACK_PRODUCTS.filter((p) => p.id !== product.id).slice(0, 6);

    return { product, reviews, relatedProducts };
  } catch {
    if (!fallbackMatch) {
      return { product: null, reviews: [], relatedProducts: [] };
    }
    return {
      product: fallbackMatch,
      reviews: FALLBACK_REVIEWS,
      relatedProducts: FALLBACK_PRODUCTS.filter(
        (p) => p.id !== fallbackMatch.id
      ).slice(0, 6),
    };
  }
}

export async function generateMetadata({
  params,
}: ProductDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { product } = await loadProductDetail(slug);
  if (!product) {
    return { title: "Product Not Found" };
  }
  const price = formatBDT(
    getEffectivePrice(product.price, product.discount_price)
  );
  return {
    title: product.name,
    description:
      product.short_description ||
      `Buy ${product.name} for ${price} at Mandi Store Bangladesh.`,
  };
}

export default async function ProductDetailPage({
  params,
}: ProductDetailPageProps) {
  const { slug } = await params;
  const { product, reviews, relatedProducts } = await loadProductDetail(slug);

  if (!product) {
    notFound();
  }

  return (
    <StorefrontShell>
      <ProductDetailClient
        product={product}
        initialReviews={reviews}
        relatedProducts={relatedProducts}
      />
    </StorefrontShell>
  );
}
