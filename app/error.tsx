"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { SITE_NAME } from "@/lib/constants";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Mandi Store runtime error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-page-bg px-4">
      <div className="mandi-card w-full max-w-md p-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-soft text-sky-primary">
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-bold text-ink-primary">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          {SITE_NAME} encountered an unexpected error while loading this page.
          Please try again or return to the homepage.
        </p>
        {error.digest && (
          <p className="mt-3 rounded-lg bg-slate-100 px-3 py-1.5 font-mono text-xs text-slate-500">
            Error ID: {error.digest}
          </p>
        )}
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <button type="button" onClick={reset} className="btn-sky">
            <RotateCcw className="h-4 w-4" />
            Try Again
          </button>
          <Link href="/" className="btn-sky-outline">
            <Home className="h-4 w-4" />
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
