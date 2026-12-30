"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Database, ExternalLink, Loader2, Sparkles } from "lucide-react";
import { useToast } from "@/components/providers/ToastProvider";

interface DatabaseSetupBannerProps {
  schemaMissing: boolean;
  catalogEmpty: boolean;
  supabaseProjectRef: string | null;
}

export function DatabaseSetupBanner({
  schemaMissing,
  catalogEmpty,
  supabaseProjectRef,
}: DatabaseSetupBannerProps) {
  const router = useRouter();
  const { success, error: showError } = useToast();
  const [seeding, setSeeding] = useState(false);

  if (!schemaMissing && !catalogEmpty) {
    return null;
  }

  const sqlEditorUrl = supabaseProjectRef
    ? `https://supabase.com/dashboard/project/${supabaseProjectRef}/sql/new`
    : "https://supabase.com/dashboard";

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/admin/seed", { method: "POST" });
      const json = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || "Could not seed catalog data");
      }
      success("Store Catalog Seeded!", json.message);
      router.refresh();
    } catch (err) {
      showError(
        "Seed failed",
        err instanceof Error ? err.message : "Run supabase/schema.sql first"
      );
    } finally {
      setSeeding(false);
    }
  };

  if (schemaMissing) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-950 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-200/70 text-amber-800">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold">
                Supabase Database Tables Need Initial Migration
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-amber-900">
                Your Supabase project is connected, but the database tables have not been created
                yet. Open the Supabase SQL Editor and run{" "}
                <code className="rounded bg-amber-200/60 px-1.5 py-0.5 font-mono">
                  supabase/schema.sql
                </code>{" "}
                followed by{" "}
                <code className="rounded bg-amber-200/60 px-1.5 py-0.5 font-mono">
                  supabase/seed.sql
                </code>{" "}
                from your GitHub repository to activate live orders, products, coupons, and role
                management.
              </p>
            </div>
          </div>
          <a
            href={sqlEditorUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-sky shrink-0 text-xs"
          >
            Open Supabase SQL Editor
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-sky-200 bg-sky-soft/60 p-5 text-ink-primary shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-primary text-white">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-sky-dark">
              Your Live Store Catalog is Empty — Seed Default Bangladesh Data in 1 Click
            </h2>
            <p className="mt-1 max-w-2xl text-xs text-ink-secondary">
              Populate 10 categories, 4 hero banners, 3 promo coupons (MANDI10, SKY200,
              WELCOME150), MFS payment settings, and 12 sample BDT products directly into Supabase.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSeed}
          disabled={seeding}
          className="btn-sky shrink-0 text-xs"
        >
          {seeding ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Seeding Store...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Seed Mandi Store Data
            </>
          )}
        </button>
      </div>
    </div>
  );
}
