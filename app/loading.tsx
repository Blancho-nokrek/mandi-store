export default function Loading() {
  return (
    <div className="min-h-screen bg-page-bg">
      {/* Sky Blue Header Skeleton */}
      <div className="h-16 w-full bg-sky-primary/90 shadow-sm">
        <div className="mandi-container flex h-full items-center justify-between gap-4">
          <div className="h-8 w-36 animate-pulse rounded-lg bg-white/30" />
          <div className="hidden h-10 max-w-xl flex-1 animate-pulse rounded-lg bg-white/30 md:block" />
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 animate-pulse rounded-full bg-white/30" />
            <div className="h-8 w-8 animate-pulse rounded-full bg-white/30" />
            <div className="h-8 w-20 animate-pulse rounded-lg bg-white/30" />
          </div>
        </div>
      </div>

      {/* Main Content Skeleton */}
      <div className="mandi-container space-y-6 py-6">
        {/* Hero Split */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="hidden h-80 animate-pulse rounded-xl border border-card-border bg-white p-4 lg:col-span-3 lg:block">
            <div className="space-y-3">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="h-6 rounded-md bg-sky-soft/70" />
              ))}
            </div>
          </div>
          <div className="h-64 animate-pulse rounded-xl bg-gradient-to-r from-sky-soft via-sky-primary/20 to-sky-soft sm:h-80 lg:col-span-9" />
        </div>

        {/* Quick Icon Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-16 animate-pulse rounded-xl border border-card-border bg-white"
            />
          ))}
        </div>

        {/* Product Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 12 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-xl border border-card-border bg-white p-2.5"
            >
              <div className="aspect-square w-full animate-pulse rounded-lg bg-slate-100" />
              <div className="mt-3 space-y-2">
                <div className="h-3.5 w-4/5 animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-sky-soft" />
                <div className="h-3 w-2/3 animate-pulse rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
