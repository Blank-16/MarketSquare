"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, BadgeCheck, PackageCheck, RefreshCcw, ShieldCheck, Store, Truck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, type CSSProperties } from "react";
import { ProductCard } from "@/components/ProductCard";
import { ProductCardSkeleton } from "@/components/ui/Skeleton";
import { defaultFilters, type CatalogFilters } from "@/lib/catalogFilters";
import { productService } from "@/services/productService";

const categoryVisuals: Record<string, { image: string; detail: string }> = {
  "home-living": {
    image: "/assets/frontend_assets/ceramic_vase.jpg",
    detail: "Lighting, linens and kitchen",
  },
  "jewelry-accessories": {
    image: "/assets/frontend_assets/gold_earrings.jpg",
    detail: "Small-batch finishing",
  },
  "art-collectibles": {
    image: "/assets/frontend_assets/abstract_painting.jpg",
    detail: "Prints, objects and studies",
  },
  "craft-supplies": { image: "/assets/frontend_assets/watercolor_set.jpg", detail: "Tools for making" },
};

const fallbackCategory = { image: "/placeholder-product.webp", detail: "Explore the collection" };

const benefits = [
  { Icon: Store, title: "Independent stores", body: "One dependable checkout" },
  { Icon: ShieldCheck, title: "Protected payments", body: "Secure Stripe processing" },
  { Icon: Truck, title: "Tracked delivery", body: "Standard and express options" },
  { Icon: RefreshCcw, title: "30-day returns", body: "Simple order-based requests" },
];

const heroItems = [
  {
    src: "/images/catalog/ceramic-lamp.webp",
    alt: "Sculpted ceramic table lamp",
    label: "Ceramic lamps",
    style: "left-[2%] top-[8%] w-[48%]",
  },
  {
    src: "/images/catalog/organic-bedding.webp",
    alt: "Organic cotton bedding",
    label: "Bedding",
    style: "right-[2%] top-[0%] w-[44%]",
  },
  {
    src: "/images/catalog/gold-hoops.webp",
    alt: "Gold hoop earrings",
    label: "Jewelry",
    style: "left-[28%] bottom-[0%] w-[42%]",
  },
] as const;

const selectClass =
  "h-10 cursor-pointer rounded-full border border-teal-500/10 bg-canvas-2/80 px-4 text-sm font-medium text-ink-950 outline-none hover:border-brand-500/40 focus:ring-2 focus:ring-brand-500/50 dark:border-slate-700/40";

const pagerButtonClass =
  "rounded-full border border-teal-500/15 bg-canvas-2/80 px-5 py-2.5 text-sm font-medium text-ink-950 hover:border-brand-500/50 disabled:opacity-40 dark:border-slate-700/40";

const PAGE_SIZE = 20;

export function CatalogHome({
  filters = defaultFilters,
  onFiltersChange,
}: {
  filters?: CatalogFilters;
  onFiltersChange?: (patch: Partial<CatalogFilters>) => void;
}) {
  const queryClient = useQueryClient();
  const { q: searchQuery, category: categorySlug, minPrice, maxPrice, sort, page } = filters;

  const categories = useQuery({ queryKey: ["categories"], queryFn: productService.listCategories });
  const categoryId = categories.data?.find((category) => category.slug === categorySlug)?.id;
  const categoryPending = Boolean(categorySlug) && !categories.data;

  const searchParams = {
    categoryId,
    q: searchQuery || undefined,
    minPrice,
    maxPrice,
    sort,
    size: PAGE_SIZE,
  };
  const products = useQuery({
    queryKey: ["products", categoryId, searchQuery, minPrice, maxPrice, sort, page],
    queryFn: () => productService.search({ ...searchParams, page }),
    enabled: !categoryPending,
    placeholderData: keepPreviousData,
  });
  const popular = useQuery({
    queryKey: ["popular-products"],
    queryFn: () => productService.popular(undefined, 6),
  });

  const totalPages = products.data?.totalPages ?? 0;
  useEffect(() => {
    if (categoryPending || page + 1 >= totalPages) return;
    void queryClient.prefetchQuery({
      queryKey: ["products", categoryId, searchQuery, minPrice, maxPrice, sort, page + 1],
      queryFn: () => productService.search({ ...searchParams, page: page + 1 }),
    });
    // searchParams is derived from the other dependencies
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryClient, categoryPending, categoryId, searchQuery, minPrice, maxPrice, sort, page, totalPages]);

  function update(patch: Partial<CatalogFilters>) {
    onFiltersChange?.({ page: 0, ...patch });
  }

  function scrollToCatalog() {
    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <main>
      {!searchQuery && (
        <>
          <section className="hero-backdrop relative overflow-hidden">
            <div className="container-shell grid min-h-[560px] items-center gap-12 py-14 lg:grid-cols-2 lg:py-20">
              <div>
                <p className="eyebrow">Independent makers, one checkout</p>
                <h1 className="display-title mt-5 text-5xl sm:text-6xl lg:text-7xl">
                  <span className="rise-line" style={{ "--i": 0 } as CSSProperties}>
                    <span>Find the uncommon.</span>
                  </span>
                  <span className="rise-line" style={{ "--i": 1 } as CSSProperties}>
                    <span>Keep the useful.</span>
                  </span>
                </h1>
                <p className="mt-6 max-w-xl text-base leading-7 text-ink-700 sm:text-lg">
                  Homeware, jewelry, art and maker supplies from independent stores, with clear options and
                  one protected checkout.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <a
                    href="#catalog"
                    className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-medium text-on-primary hover:bg-primary-hover hover:shadow-glow"
                  >
                    Shop the latest finds <ArrowRight aria-hidden="true" size={17} />
                  </a>
                  <Link
                    href="/register"
                    className="glass inline-flex items-center rounded-full px-6 py-3.5 text-sm font-medium text-ink-950 hover:border-brand-500/50"
                  >
                    Open a storefront
                  </Link>
                </div>
                <p className="mt-6 text-sm text-ink-500">
                  New here? Code <span className="font-semibold text-ink-950">WELCOME10</span> takes 10% off a
                  first order of $25 or more.
                </p>
              </div>

              <div
                className="relative mx-auto aspect-[1/0.95] w-full max-w-xl"
                aria-label="A selection of handmade goods"
              >
                {heroItems.map((item, index) => (
                  <figure
                    key={item.src}
                    className={`tag-drop absolute ${item.style}`}
                    style={{ "--i": index } as CSSProperties}
                  >
                    <div className="glass-strong relative aspect-square overflow-hidden rounded-3xl p-1.5 shadow-float">
                      <div className="relative h-full w-full overflow-hidden rounded-[1.25rem]">
                        <Image
                          src={item.src}
                          alt={item.alt}
                          fill
                          priority={index === 0}
                          sizes="(max-width: 1024px) 45vw, 22vw"
                          className="object-cover"
                        />
                      </div>
                    </div>
                    <figcaption className="glass-strong absolute bottom-4 left-4 rounded-full px-3 py-1 text-xs font-medium text-ink-950">
                      {item.label}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>

          <section className="container-shell" aria-label="Shopping benefits">
            <ul className="glass grid grid-cols-2 gap-x-6 gap-y-5 rounded-2xl px-6 py-5 md:grid-cols-4">
              {benefits.map(({ Icon, title, body }) => (
                <li key={title} className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700">
                    <Icon aria-hidden="true" size={19} />
                  </span>
                  <div>
                    <p className="text-sm font-medium tracking-tight">{title}</p>
                    <p className="text-xs text-ink-500">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section id="categories" className="container-shell scroll-mt-40 py-16 sm:py-20">
            <div className="mb-8 flex items-end justify-between gap-6">
              <h2 className="display-title text-3xl sm:text-4xl">Shop by collection</h2>
              <p className="hidden max-w-sm text-right text-sm leading-6 text-ink-500 md:block">
                Each collection comes from verified sellers, with real variants and live inventory.
              </p>
            </div>
            <div className="scrollbar-none flex gap-4 overflow-x-auto pb-3 xl:grid xl:grid-cols-5 xl:overflow-visible">
              <button
                type="button"
                aria-pressed={categorySlug === undefined}
                onClick={() => update({ category: undefined })}
                className={`board relative flex min-h-56 min-w-44 flex-col justify-between rounded-2xl p-5 text-left text-white hover:-translate-y-0.5 hover:shadow-glow xl:min-w-0 ${categorySlug === undefined ? "ring-2 ring-accent-400/70 ring-offset-2 ring-offset-canvas" : ""}`}
              >
                <span className="display-title text-3xl">Shop all</span>
                <span className="flex items-center gap-2 text-sm text-slate-200">
                  Browse every listing <ArrowRight aria-hidden="true" size={15} />
                </span>
              </button>
              {categories.data?.map((category) => {
                const visual = categoryVisuals[category.slug] ?? fallbackCategory;
                const selected = categorySlug === category.slug;
                return (
                  <button
                    type="button"
                    aria-pressed={selected}
                    key={category.id}
                    onClick={() => update({ category: category.slug })}
                    className={`tag-card group min-w-56 overflow-hidden text-left xl:min-w-0 ${selected ? "ring-2 ring-accent-400/70 ring-offset-2 ring-offset-canvas" : ""}`}
                  >
                    <span className="relative block aspect-[1.35] overflow-hidden bg-canvas-2">
                      <Image
                        src={visual.image}
                        alt=""
                        fill
                        sizes="(max-width: 1280px) 224px, 18vw"
                        className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                      />
                    </span>
                    <span className="block p-4">
                      <span className="block text-lg font-semibold tracking-tight">{category.name}</span>
                      <span className="mt-1 flex items-center justify-between gap-2 text-xs text-ink-500">
                        {visual.detail}
                        <ArrowRight aria-hidden="true" size={14} className="shrink-0" />
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="container-shell pb-16">
            <div className="glass grid overflow-hidden rounded-3xl lg:grid-cols-[0.8fr_1.2fr]">
              <div className="p-8 sm:p-12">
                <h2 className="display-title max-w-lg text-3xl sm:text-4xl">
                  Good tools change what feels possible.
                </h2>
                <p className="mt-4 max-w-md text-sm leading-6 text-ink-700">
                  Paint, stitch, shape and build with maker kits chosen for useful components, not filler.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    update({ category: "craft-supplies" });
                    scrollToCatalog();
                  }}
                  className="mt-7 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-on-primary hover:bg-primary-hover hover:shadow-glow"
                >
                  Browse maker supplies <ArrowRight aria-hidden="true" size={16} />
                </button>
              </div>
              <div className="relative min-h-72 bg-canvas-2">
                <Image
                  src="/assets/frontend_assets/p_img14.png"
                  alt="Leathercraft tools from the Craft Supplies collection"
                  fill
                  sizes="(max-width: 1024px) 100vw, 60vw"
                  className="object-cover"
                />
              </div>
            </div>
          </section>
        </>
      )}

      {popular.data && popular.data.length > 0 && !searchQuery && (
        <section className="container-shell pb-16">
          <div className="mb-6 flex items-end justify-between">
            <h2 className="display-title text-3xl sm:text-4xl">Popular right now</h2>
            <span className="hidden items-center gap-2 text-xs font-medium text-success-500 sm:flex">
              <PackageCheck aria-hidden="true" size={16} /> Updated regularly
            </span>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {popular.data.map((product) => (
              <ProductCard key={product.id} product={product} compact />
            ))}
          </div>
        </section>
      )}

      <section id="catalog" className={`container-shell scroll-mt-40 pb-16 ${searchQuery ? "pt-10" : ""}`}>
        <div className="mb-8 flex flex-col gap-5 border-b border-teal-500/10 pb-6 lg:flex-row lg:items-end lg:justify-between dark:border-slate-700/30">
          <div>
            <h2 className="display-title text-3xl sm:text-4xl">
              {searchQuery ? `Results for “${searchQuery}”` : "The latest finds"}
            </h2>
            {products.data && (
              <p className="mt-2 flex items-center gap-2 text-sm text-ink-500">
                <BadgeCheck aria-hidden="true" size={16} className="text-brand-500" />
                {products.data.totalElements.toLocaleString()} verified listings
              </p>
            )}
          </div>
          <div className="glass flex flex-wrap gap-2 rounded-full p-1.5">
            <label className="sr-only" htmlFor="price-range">
              Price range
            </label>
            <select
              id="price-range"
              value={`${minPrice ?? ""}-${maxPrice ?? ""}`}
              onChange={(event) => {
                const [min, max] = event.target.value.split("-");
                update({ minPrice: min ? Number(min) : undefined, maxPrice: max ? Number(max) : undefined });
              }}
              className={selectClass}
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
              onChange={(event) => update({ sort: event.target.value as CatalogFilters["sort"] })}
              className={selectClass}
            >
              <option value="createdAt,desc">Newest first</option>
              <option value="price,asc">Price: low to high</option>
              <option value="price,desc">Price: high to low</option>
              <option value="title,asc">Name</option>
            </select>
          </div>
        </div>

        {(products.isLoading || categoryPending) && (
          <div
            aria-busy="true"
            className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
          >
            {Array.from({ length: 10 }, (_, index) => (
              <ProductCardSkeleton key={index} />
            ))}
          </div>
        )}
        {products.isError && (
          <div className="surface-card rounded-2xl p-12 text-center">
            <h3 className="display-title text-2xl">We could not load the market</h3>
            <button
              type="button"
              onClick={() => void products.refetch()}
              className="mt-5 rounded-full bg-primary px-6 py-3 text-sm font-medium text-on-primary hover:bg-primary-hover"
            >
              Try again
            </button>
          </div>
        )}
        {products.data?.content.length === 0 && (
          <div className="surface-card rounded-2xl p-12 text-center">
            <h3 className="display-title text-2xl">No finds match that search</h3>
            <p className="mt-2 text-sm text-ink-500">Try another category, price, or search phrase.</p>
            <Link
              href="/"
              className="mt-5 inline-block text-sm font-medium text-brand-700 underline underline-offset-4"
            >
              Clear all filters
            </Link>
          </div>
        )}
        <div
          className={`grid grid-cols-2 gap-4 transition-opacity sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 ${products.isPlaceholderData ? "opacity-60" : ""}`}
        >
          {products.data?.content.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
        {products.data && products.data.totalPages > 1 && (
          <nav aria-label="Catalog pages" className="mt-12 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => {
                update({ page: Math.max(0, page - 1) });
                scrollToCatalog();
              }}
              className={pagerButtonClass}
            >
              Previous
            </button>
            <span className="rounded-full bg-board px-4 py-2.5 text-xs font-medium text-white tabular-nums">
              {page + 1} / {products.data.totalPages}
            </span>
            <button
              type="button"
              disabled={page + 1 >= products.data.totalPages}
              onClick={() => {
                update({ page: page + 1 });
                scrollToCatalog();
              }}
              className={pagerButtonClass}
            >
              Next
            </button>
          </nav>
        )}
      </section>
    </main>
  );
}
