export default function ProductsLoading() {
  return (
    <div className="min-h-screen bg-page-bg">
      <div className="h-16 w-full bg-sky-primary/90" />
      <div className="mandi-container py-6">
        <div className="mb-5 h-8 w-56 animate-pulse rounded-lg bg-sky-soft" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="hidden space-y-4 rounded-xl border border-card-border bg-white p-4 lg:col-span-3 lg:block">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-8 animate-pulse rounded-lg bg-slate-100" />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-9 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-xl border border-card-border bg-white p-3"
              >
                <div className="aspect-square w-full animate-pulse rounded-lg bg-slate-100" />
                <div className="mt-3 space-y-2">
                  <div className="h-4 w-5/6 animate-pulse rounded bg-slate-200" />
                  <div className="h-4 w-1/2 animate-pulse rounded bg-sky-soft" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
