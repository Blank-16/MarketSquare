"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BadgeCheck, RefreshCcw, ShieldCheck, Truck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ProductCard } from "@/components/ProductCard";
import { productService } from "@/services/productService";

const categoryColors = [
  "bg-blue-50",
  "bg-amber-50",
  "bg-emerald-50",
  "bg-purple-50",
  "bg-rose-50",
  "bg-cyan-50",
];
const benefits = [
  { Icon: Truck, title: "Fast delivery", body: "Tracked shipping options" },
  { Icon: ShieldCheck, title: "Protected checkout", body: "Payments secured by Stripe" },
  { Icon: RefreshCcw, title: "Easy returns", body: "30-day return requests" },
  { Icon: BadgeCheck, title: "Trusted sellers", body: "Moderated marketplace stores" },
];

export function CatalogHome({ initialQuery }: { initialQuery: string }) {
  const [categoryId, setCategoryId] = useState<string>();
  const [minPrice, setMinPrice] = useState<number>();
  const [maxPrice, setMaxPrice] = useState<number>();
  const [sort, setSort] = useState("createdAt,desc");
  const [page, setPage] = useState(0);

  const categories = useQuery({ queryKey: ["categories"], queryFn: productService.listCategories });
  const products = useQuery({
    queryKey: ["products", categoryId, initialQuery, minPrice, maxPrice, sort, page],
    queryFn: () =>
      productService.search({
        categoryId,
        q: initialQuery || undefined,
        minPrice,
        maxPrice,
        sort,
        page,
        size: 20,
      }),
  });
  const popular = useQuery({
    queryKey: ["popular-products"],
    queryFn: () => productService.popular(undefined, 6),
  });

  function resetPage(action: () => void) {
    action();
    setPage(0);
  }

  return (
    <main>
      <section className="bg-gradient-to-r from-[#0d2c75] via-brand-700 to-[#3a1f89] text-white">
        <div className="container-shell grid min-h-[390px] items-center gap-10 py-12 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <p className="mb-4 inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-bold tracking-wide uppercase">
              Big marketplace savings
            </p>
            <h1 className="max-w-3xl text-4xl leading-tight font-black tracking-tight sm:text-5xl lg:text-6xl">
              Everything you need, at prices worth opening the app for.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-blue-100 sm:text-lg">
              Compare variants, shop protected payments, and track every order from one dependable
              marketplace.
            </p>
            <a
              href="#catalog"
              className="mt-8 inline-flex items-center gap-2 rounded-md bg-accent-400 px-6 py-3 text-sm font-black text-ink-950 hover:bg-accent-500"
            >
              Shop today&apos;s picks <ArrowRight aria-hidden="true" size={18} />
            </a>
          </div>
          <div className="hidden rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur lg:block">
            <p className="text-sm font-bold text-blue-100">THIS WEEK</p>
            <p className="mt-3 text-3xl font-black">Save 10% on your first order</p>
            <p className="mt-3 text-sm leading-6 text-blue-100">
              Use code WELCOME10 on eligible carts over $25. Terms apply.
            </p>
            <div className="mt-8 rounded-xl bg-white p-5 text-ink-950">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-ink-500">Offer code</span>
                <span className="rounded bg-brand-50 px-3 py-1 font-mono text-sm font-bold text-brand-700">
                  WELCOME10
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Shopping benefits" className="border-b border-line bg-white">
        <div className="container-shell grid grid-cols-2 gap-px bg-line md:grid-cols-4">
          {benefits.map(({ Icon, title, body }) => (
            <div key={title} className="flex items-center gap-3 bg-white px-4 py-5">
              <Icon aria-hidden="true" className="shrink-0 text-brand-600" size={23} />
              <div>
                <p className="text-sm font-bold">{title}</p>
                <p className="mt-0.5 text-xs text-ink-500">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="container-shell py-10">
        <div className="mb-5 flex items-end justify-between">
          <div>
            <p className="text-xs font-bold tracking-widest text-brand-600 uppercase">Browse faster</p>
            <h2 className="mt-1 text-2xl font-black">Shop by category</h2>
          </div>
        </div>
        <div className="scrollbar-none flex gap-3 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => resetPage(() => setCategoryId(undefined))}
            className={`min-w-32 rounded-xl border px-5 py-6 text-left ${categoryId === undefined ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line bg-white"}`}
          >
            <span className="text-sm font-black">All products</span>
          </button>
          {categories.data?.map((category, index) => (
            <button
              type="button"
              key={category.id}
              onClick={() => resetPage(() => setCategoryId(category.id))}
              className={`min-w-40 rounded-xl border px-5 py-6 text-left ${categoryId === category.id ? "border-brand-500 ring-2 ring-brand-100" : "border-line"} ${categoryColors[index % categoryColors.length] ?? "bg-white"}`}
            >
              <span className="text-sm font-black">{category.name}</span>
              <span className="mt-1 block text-xs text-ink-500">Explore collection</span>
            </button>
          ))}
        </div>
      </section>

      {popular.data && popular.data.length > 0 && !initialQuery && (
        <section className="container-shell pb-10">
          <div className="surface-card rounded-xl p-5 sm:p-7">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-black sm:text-2xl">Popular right now</h2>
              <span className="text-xs font-bold text-success-500">Updated regularly</span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {popular.data.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section id="catalog" className="container-shell scroll-mt-36 pb-10">
        <div className="mb-5 flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold tracking-widest text-brand-600 uppercase">Marketplace catalog</p>
            <h2 className="mt-1 text-2xl font-black">
              {initialQuery ? `Results for “${initialQuery}”` : "Recommended for you"}
            </h2>
            {products.data && (
              <p className="mt-1 text-sm text-ink-500">
                {products.data.totalElements.toLocaleString()} products
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="sr-only" htmlFor="price-range">
              Price range
            </label>
            <select
              id="price-range"
              value={`${minPrice ?? ""}-${maxPrice ?? ""}`}
              onChange={(event) => {
                const [min, max] = event.target.value.split("-");
                resetPage(() => {
                  setMinPrice(min ? Number(min) : undefined);
                  setMaxPrice(max ? Number(max) : undefined);
                });
              }}
              className="h-10 rounded-md border border-line bg-white px-3 text-sm font-semibold"
            >
              <option value="-">Any price</option>
              <option value="0-25">Under $25</option>
              <option value="25-100">$25–$100</option>
              <option value="100-500">$100–$500</option>
              <option value="500-">$500+</option>
            </select>
            <label className="sr-only" htmlFor="sort-products">
              Sort products
            </label>
            <select
              id="sort-products"
              value={sort}
              onChange={(event) => resetPage(() => setSort(event.target.value))}
              className="h-10 rounded-md border border-line bg-white px-3 text-sm font-semibold"
            >
              <option value="createdAt,desc">Newest</option>
              <option value="price,asc">Price: low to high</option>
              <option value="price,desc">Price: high to low</option>
              <option value="title,asc">Name</option>
            </select>
          </div>
        </div>

        {products.isLoading && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 10 }, (_, index) => (
              <div key={index} className="aspect-[0.72] animate-pulse rounded-lg bg-slate-200" />
            ))}
          </div>
        )}
        {products.isError && (
          <div className="surface-card rounded-xl p-10 text-center">
            <h3 className="text-lg font-black">We couldn&apos;t load the catalog</h3>
            <button
              type="button"
              onClick={() => void products.refetch()}
              className="mt-4 rounded-md bg-brand-600 px-5 py-2 text-sm font-bold text-white"
            >
              Try again
            </button>
          </div>
        )}
        {products.data?.content.length === 0 && (
          <div className="surface-card rounded-xl p-12 text-center">
            <h3 className="text-xl font-black">No products found</h3>
            <p className="mt-2 text-sm text-ink-500">Try another category, price range, or search phrase.</p>
            <Link href="/" className="mt-5 inline-block text-sm font-bold text-brand-600">
              Clear filters
            </Link>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {products.data?.content.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
        {products.data && products.data.totalPages > 1 && (
          <nav aria-label="Catalog pages" className="mt-8 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((value) => Math.max(0, value - 1))}
              className="rounded-md border border-line bg-white px-5 py-2 text-sm font-bold disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-sm text-ink-500">
              Page {page + 1} of {products.data.totalPages}
            </span>
            <button
              type="button"
              disabled={page + 1 >= products.data.totalPages}
              onClick={() => setPage((value) => value + 1)}
              className="rounded-md border border-line bg-white px-5 py-2 text-sm font-bold disabled:opacity-40"
            >
              Next
            </button>
          </nav>
        )}
      </section>
    </main>
  );
}
