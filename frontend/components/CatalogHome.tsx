"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BadgeCheck, PackageCheck, RefreshCcw, ShieldCheck, Store, Truck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ProductCard } from "@/components/ProductCard";
import { productService } from "@/services/productService";

const categoryVisuals: Record<string, { image: string; detail: string; tone: string; imageTone: string }> = {
  "home-living": {
    image: "/assets/frontend_assets/ceramic_vase.jpg",
    detail: "Lighting, linens & kitchen",
    tone: "bg-[#dfe8dd]",
    imageTone: "bg-[#edf2ea]",
  },
  "jewelry-accessories": {
    image: "/assets/frontend_assets/gold_earrings.jpg",
    detail: "Small-batch finishing",
    tone: "bg-[#f4dfbf]",
    imageTone: "bg-[#fbf1df]",
  },
  "art-collectibles": {
    image: "/assets/frontend_assets/abstract_painting.jpg",
    detail: "Prints, objects & studies",
    tone: "bg-[#ddd8e7]",
    imageTone: "bg-[#efedf4]",
  },
  "craft-supplies": {
    image: "/assets/frontend_assets/watercolor_set.jpg",
    detail: "Tools for making",
    tone: "bg-[#d7e7ea]",
    imageTone: "bg-[#eaf3f4]",
  },
};

const fallbackCategory = {
  image: "/placeholder-product.jpg",
  detail: "Explore the collection",
  tone: "bg-stone-200",
  imageTone: "bg-stone-100",
};

const benefits = [
  { Icon: Store, title: "Independent stores", body: "One dependable checkout" },
  { Icon: ShieldCheck, title: "Protected payments", body: "Secure Stripe processing" },
  { Icon: Truck, title: "Tracked delivery", body: "Standard and express options" },
  { Icon: RefreshCcw, title: "30-day returns", body: "Simple order-based requests" },
];

export function CatalogHome({
  initialQuery,
  initialCategorySlug,
}: {
  initialQuery: string;
  initialCategorySlug?: string;
}) {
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

  useEffect(() => {
    if (!categories.data) return;
    setCategoryId(categories.data.find((category) => category.slug === initialCategorySlug)?.id);
    setPage(0);
  }, [categories.data, initialCategorySlug]);

  function resetPage(action: () => void) {
    action();
    setPage(0);
  }

  return (
    <main>
      {!initialQuery && (
        <>
          <section className="paper-grid relative overflow-hidden border-b border-line bg-[#ece9df]">
            <div className="absolute -top-32 -left-32 h-80 w-80 rounded-full bg-accent-400/25 blur-3xl" />
            <div className="container-shell relative grid min-h-[560px] items-center gap-10 py-12 lg:grid-cols-[0.88fr_1.12fr] lg:py-16">
              <div className="relative z-10">
                <p className="eyebrow">The marketplace, thoughtfully edited</p>
                <h1 className="display-title mt-5 max-w-2xl text-5xl leading-[0.98] text-ink-950 sm:text-6xl lg:text-7xl">
                  Find the uncommon. Keep the useful.
                </h1>
                <p className="mt-6 max-w-xl text-base leading-7 text-ink-700 sm:text-lg">
                  Distinctive homeware, jewelry, art, and maker supplies from independent stores— with clear
                  options and one protected checkout.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <a
                    href="#catalog"
                    className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-6 py-3.5 text-sm font-black text-white shadow-lg shadow-brand-700/15 hover:-translate-y-0.5 hover:bg-brand-700"
                  >
                    Shop the new edit <ArrowRight aria-hidden="true" size={18} />
                  </a>
                  <Link
                    href="/register"
                    className="inline-flex items-center rounded-full border border-ink-950/20 bg-white/60 px-6 py-3.5 text-sm font-black backdrop-blur hover:bg-white"
                  >
                    Open a storefront
                  </Link>
                </div>
                <dl className="mt-10 grid max-w-xl grid-cols-3 border-t border-ink-950/15 pt-5">
                  {[
                    ["40+", "curated finds"],
                    ["6", "independent stores"],
                    ["4", "signature collections"],
                  ].map(([value, label]) => (
                    <div key={label}>
                      <dt className="text-2xl font-black">{value}</dt>
                      <dd className="mt-1 text-[11px] font-bold tracking-wide text-ink-500 uppercase">
                        {label}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="relative min-h-[420px] sm:min-h-[500px]">
                <div className="absolute top-0 right-0 h-[82%] w-[82%] overflow-hidden rounded-[2.5rem] bg-[#e2e6df] shadow-float">
                  <Image
                    src="/images/catalog/organic-bedding.webp"
                    alt="Organic bedding from the Home and Living collection"
                    fill
                    priority
                    sizes="(max-width: 1024px) 82vw, 46vw"
                    className="object-cover"
                  />
                  <div className="absolute right-5 bottom-5 left-5 flex items-end justify-between rounded-2xl bg-white/90 p-4 backdrop-blur-md">
                    <div>
                      <p className="text-[10px] font-black tracking-[0.18em] text-brand-700 uppercase">
                        The soft home edit
                      </p>
                      <p className="mt-1 text-sm font-black">Natural texture, calmer rooms</p>
                    </div>
                    <ArrowRight aria-hidden="true" className="text-brand-600" size={20} />
                  </div>
                </div>
                <div className="absolute bottom-0 left-0 h-[48%] w-[43%] rotate-[-3deg] overflow-hidden rounded-[2rem] border-[8px] border-[#ece9df] bg-white shadow-float transition-transform hover:rotate-0">
                  <Image
                    src="/images/catalog/ceramic-lamp.webp"
                    alt="Sculpted ceramic table lamp"
                    fill
                    sizes="(max-width: 1024px) 43vw, 22vw"
                    className="object-cover"
                  />
                </div>
                <div className="absolute top-[10%] left-[2%] rounded-2xl bg-accent-400 px-4 py-3 text-ink-950 shadow-lg sm:left-[8%]">
                  <p className="text-[10px] font-black tracking-widest uppercase">First order</p>
                  <p className="mt-1 text-lg font-black">10% off</p>
                  <p className="text-[10px] font-bold">Code WELCOME10</p>
                </div>
              </div>
            </div>
          </section>

          <section className="bg-brand-700 text-white" aria-label="Shopping benefits">
            <div className="container-shell grid grid-cols-2 divide-x divide-y divide-white/10 md:grid-cols-4 md:divide-y-0">
              {benefits.map(({ Icon, title, body }) => (
                <div key={title} className="flex items-center gap-3 px-3 py-5 sm:px-5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 text-accent-400">
                    <Icon aria-hidden="true" size={19} />
                  </span>
                  <div>
                    <p className="text-sm font-black">{title}</p>
                    <p className="mt-0.5 text-[11px] text-brand-100">{body}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section id="categories" className="container-shell scroll-mt-40 py-12 sm:py-16">
            <div className="mb-7 flex items-end justify-between gap-6">
              <div>
                <p className="eyebrow">Four corners of the square</p>
                <h2 className="display-title mt-3 text-3xl sm:text-4xl">Shop by collection</h2>
              </div>
              <p className="hidden max-w-sm text-right text-sm leading-6 text-ink-500 md:block">
                Browse focused collections from verified sellers, each with real variants and live inventory.
              </p>
            </div>
            <div className="scrollbar-none flex gap-4 overflow-x-auto pb-3 xl:grid xl:grid-cols-5 xl:overflow-visible">
              <button
                type="button"
                aria-pressed={categoryId === undefined}
                onClick={() => resetPage(() => setCategoryId(undefined))}
                className={`group relative min-h-56 min-w-44 overflow-hidden rounded-[1.5rem] p-5 text-left text-white xl:min-w-0 ${categoryId === undefined ? "ring-4 ring-accent-400/50" : ""} bg-ink-950`}
              >
                <div className="paper-grid absolute inset-0 opacity-30" />
                <span className="relative text-[10px] font-black tracking-[0.18em] text-accent-400 uppercase">
                  The full market
                </span>
                <span className="display-title relative mt-4 block text-3xl leading-none">Shop all</span>
                <span className="relative mt-20 flex items-center gap-2 text-xs font-bold text-stone-300">
                  Browse every listing <ArrowRight aria-hidden="true" size={15} />
                </span>
              </button>
              {categories.data?.map((category) => {
                const visual = categoryVisuals[category.slug] ?? fallbackCategory;
                return (
                  <button
                    type="button"
                    aria-pressed={categoryId === category.id}
                    key={category.id}
                    onClick={() => resetPage(() => setCategoryId(category.id))}
                    className={`group min-w-56 overflow-hidden rounded-[1.5rem] text-left xl:min-w-0 ${visual.tone} ${categoryId === category.id ? "ring-4 ring-brand-500/30" : ""}`}
                  >
                    <span className={`relative block aspect-[1.35] overflow-hidden ${visual.imageTone}`}>
                      <Image
                        src={visual.image}
                        alt=""
                        fill
                        sizes="(max-width: 1280px) 224px, 18vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </span>
                    <span className="block p-4">
                      <span className="display-title block text-xl leading-tight">{category.name}</span>
                      <span className="mt-1.5 flex items-center justify-between text-[11px] font-bold text-ink-700">
                        {visual.detail}
                        <ArrowRight aria-hidden="true" size={15} />
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="container-shell pb-12">
            <div className="grid overflow-hidden rounded-[2rem] bg-[#e3d4c2] lg:grid-cols-[0.78fr_1.22fr]">
              <div className="p-7 sm:p-10">
                <p className="eyebrow">Made to make</p>
                <h2 className="display-title mt-4 max-w-lg text-4xl leading-[1.05]">
                  Good tools change what feels possible.
                </h2>
                <p className="mt-4 max-w-md text-sm leading-6 text-ink-700">
                  Paint, stitch, shape, and build with maker kits selected for useful components—not filler.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const craft = categories.data?.find((category) => category.slug === "craft-supplies");
                    resetPage(() => setCategoryId(craft?.id));
                    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="mt-7 inline-flex items-center gap-2 rounded-full bg-ink-950 px-5 py-3 text-sm font-black text-white hover:-translate-y-0.5"
                >
                  Browse maker supplies <ArrowRight aria-hidden="true" size={17} />
                </button>
              </div>
              <div className="relative min-h-72 bg-[#eceae4]">
                <Image
                  src="/assets/frontend_assets/p_img14.png"
                  alt="Leathercraft tools from the Craft Supplies collection"
                  fill
                  sizes="(max-width: 1024px) 100vw, 60vw"
                  className="object-cover"
                />
                <span className="absolute right-5 bottom-5 rounded-full bg-white/90 px-4 py-2 text-xs font-black backdrop-blur">
                  10+ maker listings
                </span>
              </div>
            </div>
          </section>
        </>
      )}

      {popular.data && popular.data.length > 0 && !initialQuery && (
        <section className="container-shell pb-12">
          <div className="rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-8">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <p className="eyebrow">Market favorites</p>
                <h2 className="display-title mt-2 text-3xl">Popular right now</h2>
              </div>
              <span className="hidden items-center gap-2 text-xs font-bold text-success-500 sm:flex">
                <PackageCheck aria-hidden="true" size={17} /> Updated regularly
              </span>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {popular.data.map((product) => (
                <ProductCard key={product.id} product={product} compact />
              ))}
            </div>
          </div>
        </section>
      )}

      <section id="catalog" className={`container-shell scroll-mt-40 pb-12 ${initialQuery ? "pt-10" : ""}`}>
        <div className="mb-7 flex flex-col gap-5 border-b border-ink-950/15 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="eyebrow">{initialQuery ? "Search results" : "Fresh on the square"}</p>
            <h2 className="display-title mt-3 text-3xl sm:text-4xl">
              {initialQuery ? `Results for “${initialQuery}”` : "The latest finds"}
            </h2>
            {products.data && (
              <p className="mt-2 flex items-center gap-2 text-sm text-ink-500">
                <BadgeCheck aria-hidden="true" size={16} className="text-brand-600" />
                {products.data.totalElements.toLocaleString()} verified listings
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2 rounded-2xl border border-line bg-surface p-2 shadow-card">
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
              className="h-10 rounded-xl border-0 bg-canvas px-3 text-sm font-bold outline-none focus:ring-2 focus:ring-brand-500"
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
              className="h-10 rounded-xl border-0 bg-canvas px-3 text-sm font-bold outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="createdAt,desc">Newest first</option>
              <option value="price,asc">Price: low to high</option>
              <option value="price,desc">Price: high to low</option>
              <option value="title,asc">Name</option>
            </select>
          </div>
        </div>

        {products.isLoading && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 10 }, (_, index) => (
              <div key={index} className="aspect-[0.7] animate-pulse rounded-[1.5rem] bg-stone-200" />
            ))}
          </div>
        )}
        {products.isError && (
          <div className="surface-card rounded-[2rem] p-12 text-center">
            <h3 className="display-title text-2xl">We couldn&apos;t load the market</h3>
            <button
              type="button"
              onClick={() => void products.refetch()}
              className="mt-5 rounded-full bg-brand-600 px-6 py-3 text-sm font-black text-white"
            >
              Try again
            </button>
          </div>
        )}
        {products.data?.content.length === 0 && (
          <div className="surface-card rounded-[2rem] p-12 text-center">
            <h3 className="display-title text-2xl">No finds match that search</h3>
            <p className="mt-2 text-sm text-ink-500">Try another category, price, or search phrase.</p>
            <Link href="/" className="mt-5 inline-block text-sm font-black text-brand-600">
              Clear all filters
            </Link>
          </div>
        )}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {products.data?.content.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
        {products.data && products.data.totalPages > 1 && (
          <nav aria-label="Catalog pages" className="mt-10 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => { setPage((value) => Math.max(0, value - 1)); document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" }); }}
              className="rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-black disabled:opacity-40"
            >
              Previous
            </button>
            <span className="rounded-full bg-ink-950 px-4 py-2.5 text-xs font-black text-white">
              {page + 1} / {products.data.totalPages}
            </span>
            <button
              type="button"
              disabled={page + 1 >= products.data.totalPages}
              onClick={() => { setPage((value) => value + 1); document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" }); }}
              className="rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-black disabled:opacity-40"
            >
              Next
            </button>
          </nav>
        )}
      </section>
    </main>
  );
}
