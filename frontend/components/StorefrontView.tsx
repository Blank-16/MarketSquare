"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, ChevronLeft, ChevronRight, PackageCheck, Star } from "lucide-react";
import Link from "next/link";
import { ProductCard } from "@/components/ProductCard";
import { productService } from "@/services/productService";
import { sellerService } from "@/services/sellerService";

export function StorefrontView({ id }: { id: string }) {
  const [page, setPage] = useState(0);
  const seller = useQuery({
    queryKey: ["seller", id],
    queryFn: () => sellerService.getById(id),
    retry: false,
  });
  const products = useQuery({
    queryKey: ["store-products", id, page],
    queryFn: () => productService.search({ sellerId: id, page, size: 15, sort: "createdAt,desc" }),
  });

  if (seller.isLoading) {
    return (
      <main className="container-shell py-10">
        <div className="h-[480px] animate-pulse rounded-3xl bg-line" />
      </main>
    );
  }

  if (!seller.data || seller.isError) {
    return (
      <main className="container-shell py-20 text-center">
        <h1 className="display-title text-3xl">Storefront unavailable</h1>
        <p className="mt-2 text-sm text-ink-500">This seller is not currently open on MarketSquare.</p>
        <Link href="/stores" className="mt-5 inline-block font-semibold tracking-tight text-brand-600">
          Browse approved stores
        </Link>
      </main>
    );
  }

  return (
    <main>
      <section className="border-b border-line bg-[#e5eee7] py-10 sm:py-14">
        <div className="container-shell">
          <Link
            href="/stores"
            className="text-xs font-semibold tracking-tight text-brand-700 hover:underline"
          >
            ← All storefronts
          </Link>
          <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="flex items-center gap-2 text-xs font-semibold tracking-wider text-brand-700 uppercase">
                <BadgeCheck aria-hidden="true" size={17} /> Approved marketplace seller
              </p>
              <h1 className="display-title mt-3 text-4xl sm:text-6xl">{seller.data.storeName}</h1>
            </div>
            <div className="flex gap-3">
              <div className="rounded-2xl bg-surface px-5 py-3 shadow-card">
                <p className="flex items-center gap-1 text-lg font-semibold tracking-tight">
                  {seller.data.averageRating > 0 ? seller.data.averageRating.toFixed(1) : "New"}
                  <Star aria-hidden="true" size={15} fill="currentColor" className="text-accent-500" />
                </p>
                <p className="text-[10px] font-semibold text-ink-500 uppercase">Store rating</p>
              </div>
              <div className="rounded-2xl bg-surface px-5 py-3 shadow-card">
                <p className="flex items-center gap-1 text-lg font-semibold tracking-tight">
                  <PackageCheck aria-hidden="true" size={17} className="text-brand-600" />
                  {seller.data.totalOrders.toLocaleString()}
                </p>
                <p className="text-[10px] font-semibold text-ink-500 uppercase">Orders fulfilled</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container-shell py-10 sm:py-14">
        <div className="mb-7 flex items-end justify-between border-b border-line pb-5">
          <div>
            <p className="eyebrow">From this shop</p>
            <h2 className="display-title mt-2 text-3xl">Published listings</h2>
          </div>
          {products.data && (
            <p className="text-sm font-semibold text-ink-500">
              {products.data.totalElements.toLocaleString()} items
            </p>
          )}
        </div>
        {products.isLoading && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {Array.from({ length: 10 }, (_, index) => (
              <div key={index} className="aspect-[0.72] animate-pulse rounded-3xl bg-line" />
            ))}
          </div>
        )}
        {products.isError && (
          <p role="alert" className="rounded-2xl bg-red-50 p-5 text-sm font-semibold text-danger-500">
            This store’s listings could not be loaded. Please try again.
          </p>
        )}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {products.data?.content.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
        {products.data?.content.length === 0 && (
          <p className="py-16 text-center text-sm text-ink-500">This seller has no published listings.</p>
        )}
        {products.data && products.data.totalPages > 1 && (
          <nav aria-label="Store listing pages" className="mt-10 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((current) => Math.max(0, current - 1))}
              className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface disabled:opacity-40"
            >
              <ChevronLeft aria-hidden="true" size={18} />
              <span className="sr-only">Previous page</span>
            </button>
            <span className="text-xs font-semibold tracking-tight">
              {page + 1} / {products.data.totalPages}
            </span>
            <button
              type="button"
              disabled={page + 1 >= products.data.totalPages}
              onClick={() => setPage((current) => current + 1)}
              className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface disabled:opacity-40"
            >
              <ChevronRight aria-hidden="true" size={18} />
              <span className="sr-only">Next page</span>
            </button>
          </nav>
        )}
      </section>
    </main>
  );
}
