export default function Loading() {
  return (
    <main className="container-shell py-8" aria-busy="true" aria-label="Loading marketplace">
      <div className="h-48 animate-pulse rounded-xl bg-slate-200" />
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 10 }, (_, index) => (
          <div key={index} className="h-72 animate-pulse rounded-lg bg-slate-200" />
        ))}
      </div>
    </main>
  );
}
