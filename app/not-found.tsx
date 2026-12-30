import Link from "next/link";
import { Home, Search, ShoppingBag } from "lucide-react";
import { SITE_NAME } from "@/lib/constants";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-page-bg px-4">
      <div className="mandi-card w-full max-w-md p-8 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-soft text-sky-primary">
          <ShoppingBag className="h-8 w-8" />
        </div>
        <p className="text-sm font-bold uppercase tracking-wider text-sky-primary">
          404 — Page Not Found
        </p>
        <h1 className="mt-1 text-2xl font-bold text-ink-primary">
          We couldn&apos;t find that page
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          The product or page you&apos;re looking for on {SITE_NAME} may have
          moved or is no longer available.
        </p>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link href="/" className="btn-sky">
            <Home className="h-4 w-4" />
            Go to Homepage
          </Link>
          <Link href="/products" className="btn-sky-outline">
            <Search className="h-4 w-4" />
            Browse Products
          </Link>
        </div>
      </div>
    </div>
  );
}
