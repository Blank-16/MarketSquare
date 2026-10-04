"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BadgeCheck, PackageCheck, Star, Store } from "lucide-react";
import Link from "next/link";
import { sellerService } from "@/services/sellerService";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export default function StoresPage() {
  const stores = useQuery({ queryKey: ["stores"], queryFn: () => sellerService.list() });

  return (
    <main>
      <section className="border-b border-line bg-board py-14 text-white sm:py-20">
        <div className="container-shell">
          <p className="eyebrow !text-accent-400">Independent storefronts</p>
          <h1 className="display-title mt-4 max-w-3xl text-4xl leading-tight sm:text-6xl">
            Meet the people behind the market.
          </h1>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
            Browse approved sellers, compare their track record, and shop every published listing from one
            storefront.
          </p>
        </div>
      </section>

      <section className="container-shell py-10 sm:py-14">
        {stores.isLoading && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="h-64 animate-pulse rounded-3xl bg-line" />
            ))}
          </div>
        )}
        {stores.isError && (
          <div className="surface-card rounded-3xl p-10 text-center">
            <h2 className="text-xl font-semibold tracking-tight">Storefronts could not be loaded</h2>
            <button
              type="button"
              onClick={() => void stores.refetch()}
              className="mt-4 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold tracking-tight text-on-primary"
            >
              Try again
            </button>
          </div>
        )}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {stores.data?.content.map((seller, index) => (
            <article
              key={seller.id}
              className="surface-card group overflow-hidden rounded-3xl p-6 transition hover:-translate-y-1 hover:border-brand-500/40 hover:shadow-float"
            >
              <div className="flex items-start justify-between gap-4">
                <span
                  className={`grid h-14 w-14 place-items-center rounded-2xl text-lg font-semibold tracking-tight ${index % 3 === 0 ? "bg-brand-100 text-brand-700" : index % 3 === 1 ? "bg-[#f6e4c7] text-[#7a4c19]" : "bg-[#e8e4ef] text-[#51446b]"}`}
                  aria-hidden="true"
                >
                  {initials(seller.storeName)}
                </span>
                <span className="flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold tracking-tight text-brand-700">
                  <BadgeCheck aria-hidden="true" size={14} /> Approved
                </span>
              </div>
              <h2 className="display-title mt-6 text-2xl">{seller.storeName}</h2>
              <div className="mt-4 flex flex-wrap gap-4 text-sm text-ink-500">
                <span className="flex items-center gap-1.5">
                  <Star aria-hidden="true" size={16} className="text-accent-500" />
                  <strong className="text-ink-950">
                    {seller.averageRating > 0 ? seller.averageRating.toFixed(1) : "New"}
                  </strong>
                  rating
                </span>
                <span className="flex items-center gap-1.5">
                  <PackageCheck aria-hidden="true" size={16} className="text-brand-600" />
                  {seller.totalOrders.toLocaleString()} orders
                </span>
              </div>
              <Link
                href={`/stores/${seller.id}`}
                className="mt-7 flex items-center justify-between border-t border-line pt-4 text-sm font-semibold tracking-tight text-brand-700"
              >
                Visit storefront
                <ArrowRight aria-hidden="true" size={17} className="transition group-hover:translate-x-1" />
              </Link>
            </article>
          ))}
        </div>
        {stores.data?.content.length === 0 && (
          <div className="py-20 text-center">
            <Store className="mx-auto text-brand-600" size={46} />
            <h2 className="mt-4 text-xl font-semibold tracking-tight">No approved stores yet</h2>
            <p className="mt-2 text-sm text-ink-500">New sellers will appear after marketplace review.</p>
          </div>
        )}
      </section>
    </main>
  );
}
