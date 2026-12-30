export default function AdminLoading() {
  return (
    <div className="flex min-h-screen bg-page-bg">
      {/* Sidebar Skeleton */}
      <div className="hidden w-64 shrink-0 border-r border-card-border bg-white p-4 lg:block">
        <div className="mb-6 h-10 w-40 animate-pulse rounded-lg bg-sky-soft" />
        <div className="space-y-2.5">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="h-10 animate-pulse rounded-lg bg-slate-100" />
          ))}
        </div>
      </div>

      {/* Main Panel Skeleton */}
      <div className="flex-1 p-6">
        <div className="mb-6 h-12 w-full animate-pulse rounded-xl bg-white shadow-card" />
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-xl border border-card-border bg-white"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-80 animate-pulse rounded-xl border border-card-border bg-white lg:col-span-8" />
          <div className="h-80 animate-pulse rounded-xl border border-card-border bg-white lg:col-span-4" />
        </div>
      </div>
    </div>
  );
}
