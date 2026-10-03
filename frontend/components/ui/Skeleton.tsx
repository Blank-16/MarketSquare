export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-xl bg-slate-200 ${className}`} />;
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden="true" className="tag-card overflow-hidden rounded-2xl">
      <Skeleton className="aspect-[4/5] rounded-none" />
      <div className="space-y-2.5 p-4">
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-1/4" />
        <Skeleton className="mt-4 h-10 w-full rounded-full" />
      </div>
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <main className="container-shell py-10" aria-busy="true" aria-label="Loading product">
      <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
        <div>
          <Skeleton className="aspect-square rounded-3xl" />
          <div className="mt-4 flex gap-3">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-[72px] w-[72px] rounded-2xl" />
            ))}
          </div>
        </div>
        <div className="space-y-4">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-10 w-4/5" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="mt-6 h-10 w-40" />
          <Skeleton className="mt-8 h-10 w-2/3 rounded-full" />
          <Skeleton className="mt-8 h-12 w-full rounded-full" />
          <Skeleton className="mt-8 h-48 w-full rounded-3xl" />
        </div>
      </div>
    </main>
  );
}

export function CartSkeleton() {
  return (
    <main className="container-shell py-10" aria-busy="true" aria-label="Loading">
      <Skeleton className="mb-8 h-10 w-48" />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="flex gap-4">
              <Skeleton className="h-24 w-24 shrink-0 rounded-2xl" />
              <div className="flex-1 space-y-2.5 pt-1">
                <Skeleton className="h-4 w-3/5" />
                <Skeleton className="h-3 w-1/4" />
                <Skeleton className="mt-4 h-10 w-32 rounded-full" />
              </div>
            </div>
          ))}
        </div>
        <Skeleton className="h-80 rounded-3xl" />
      </div>
    </main>
  );
}
