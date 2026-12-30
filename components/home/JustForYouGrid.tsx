import React from "react";
import Link from "next/link";
import { Sparkles, ArrowRight } from "lucide-react";
import type { Product } from "@/types/database";
import { ProductCard } from "@/components/product/ProductCard";

interface JustForYouGridProps {
  products: Product[];
}

export function JustForYouGrid({ products }: JustForYouGridProps) {
  return (
    <section className="mandi-container mt-8">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-primary text-white shadow-sm">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-extrabold tracking-tight text-ink-primary sm:text-xl">
              Just For You
            </h2>
            <p className="text-xs text-ink-secondary">
              Handpicked daily deals across Bangladesh
            </p>
          </div>
        </div>
        <Link
          href="/products"
          className="inline-flex items-center gap-1 text-xs font-bold text-sky-dark hover:text-sky-primary sm:text-sm"
        >
          View All
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      <div className="mt-7 flex justify-center">
        <Link href="/products" className="btn-sky-outline px-8">
          Explore Full Catalog
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}
