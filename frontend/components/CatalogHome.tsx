"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BadgeCheck, PackageCheck, RefreshCcw, ShieldCheck, Store, Truck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ProductCard } from "@/components/ProductCard";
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

const stallItems = [
  {
    src: "/images/catalog/ceramic-lamp.webp",
    alt: "Sculpted ceramic table lamp",
    label: "Ceramic lamps",
    tilt: "-3deg",
    from: "-9deg",
    style: "left-[4%] top-[6%] w-[46%]",
  },
  {
    src: "/images/catalog/organic-bedding.webp",
    alt: "Organic cotton bedding",
    label: "Bedding",
    tilt: "2.5deg",
    from: "9deg",
    style: "right-[3%] top-[0%] w-[44%]",
  },
  {
    src: "/images/catalog/gold-hoops.webp",
    alt: "Gold hoop earrings",
    label: "Jewelry",
    tilt: "-1.5deg",
    from: "-8deg",
    style: "left-[26%] bottom-[2%] w-[40%]",
  },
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
          <section className="board relative overflow-hidden border-b border-line text-white">
            <div className="container-shell grid min-h-[560px] items-center gap-10 py-12 lg:grid-cols-[1fr_1fr] lg:py-16">
              <div>
                <h1 className="display-title text-6xl sm:text-7xl lg:text-8xl">
                  <span className="rise-line" style={{ "--i": 0 } as React.CSSProperties}>
                    <span>Find the uncommon.</span>
                  </span>
                  <span className="rise-line" style={{ "--i": 1 } as React.CSSProperties}>
                    <span>Keep the useful.</span>
                  </span>
                </h1>
                <p className="mt-6 max-w-xl text-base leading-7 text-stone-200 sm:text-lg">
                  Homeware, jewelry, art and maker supplies from independent stores, with clear options and
                  one protected checkout.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <a
                    href="#catalog"
                    className="inline-flex items-center gap-2 rounded bg-accent-400 px-6 py-3.5 text-sm font-semibold text-on-accent hover:bg-accent-500"
                  >
                    Shop the latest finds <ArrowRight aria-hidden="true" size={18} />
                  </a>
                  <Link
                    href="/register"
                    className="inline-flex items-center rounded border border-white/40 px-6 py-3.5 text-sm font-semibold hover:bg-white/10"
                  >
                    Open a storefront
                  </Link>
                </div>
                <p className="mt-6 text-sm text-stone-300">
                  New here? Code <span className="font-semibold text-white">WELCOME10</span> takes 10% off a
                  first order of $25 or more.
                </p>
              </div>

              <div
                className="relative mx-auto aspect-[1/0.95] w-full max-w-xl"
                aria-label="A stall of handmade goods"
              >
                {stallItems.map((item, index) => (
                  <figure
                    key={item.src}
                    className={`tag-drop absolute ${item.style}`}
                    style={
                      { "--i": index, "--tilt": item.tilt, "--tilt-from": item.from } as React.CSSProperties
                    }
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -top-2 left-1/2 z-10 h-3 w-3 -translate-x-1/2 rounded bg-accent-400 ring-2 ring-board"
                    />
                    <div className="relative aspect-square overflow-hidden rounded-sm border-4 border-surface bg-surface shadow-float">
                      <Image
                        src={item.src}
                        alt={item.alt}
                        fill
                        priority={index === 0}
                        sizes="(max-width: 1024px) 45vw, 22vw"
                        className="object-cover"
                      />
                    </div>
                    <figcaption className="mt-2 inline-block rounded-sm bg-surface px-2 py-1 text-xs font-semibold text-ink-950">
                      {item.label}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </div>
          </section>

          <section className="border-b border-line bg-surface" aria-label="Shopping benefits">
            <ul className="container-shell grid grid-cols-2 gap-x-6 gap-y-4 py-5 md:grid-cols-4">
              {benefits.map(({ Icon, title, body }) => (
                <li key={title} className="flex items-center gap-3">
                  <Icon aria-hidden="true" size={22} className="shrink-0 text-brand-700" />
                  <div>
                    <p className="text-sm font-semibold">{title}</p>
                    <p className="text-xs text-ink-500">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section id="categories" className="container-shell scroll-mt-40 py-12 sm:py-16">
            <div className="mb-7 flex items-end justify-between gap-6">
              <h2 className="display-title text-4xl sm:text-5xl">Shop by collection</h2>
              <p className="hidden max-w-sm text-right text-sm leading-6 text-ink-500 md:block">
                Each collection comes from verified sellers, with real variants and live inventory.
              </p>
            </div>
            <div className="scrollbar-none flex gap-4 overflow-x-auto pb-3 xl:grid xl:grid-cols-5 xl:overflow-visible">
              <button
                type="button"
                aria-pressed={categoryId === undefined}
                onClick={() => resetPage(() => setCategoryId(undefined))}
                className={`board relative flex min-h-56 min-w-44 flex-col justify-between rounded-sm p-5 text-left text-white xl:min-w-0 ${categoryId === undefined ? "ring-4 ring-accent-400/60" : ""}`}
              >
                <span className="display-title text-4xl">Shop all</span>
                <span className="flex items-center gap-2 text-sm text-stone-200">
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
                    className={`tag-card min-w-56 overflow-hidden text-left xl:min-w-0 ${categoryId === category.id ? "ring-4 ring-brand-600/40" : ""}`}
                  >
                    <span className="relative block aspect-[1.35] overflow-hidden bg-canvas">
                      <Image
                        src={visual.image}
                        alt=""
                        fill
                        sizes="(max-width: 1280px) 224px, 18vw"
                        className="object-cover"
                      />
                    </span>
                    <span className="block p-4">
                      <span className="display-title block text-2xl">{category.name}</span>
                      <span className="mt-1.5 flex items-center justify-between text-xs text-ink-500">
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
            <div className="grid overflow-hidden rounded-sm border border-line bg-surface lg:grid-cols-[0.8fr_1.2fr]">
              <div className="p-7 sm:p-10">
                <h2 className="display-title max-w-lg text-4xl sm:text-5xl">
                  Good tools change what feels possible.
                </h2>
                <p className="mt-4 max-w-md text-sm leading-6 text-ink-700">
                  Paint, stitch, shape and build with maker kits chosen for useful components, not filler.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const craft = categories.data?.find((category) => category.slug === "craft-supplies");
                    resetPage(() => setCategoryId(craft?.id));
                    document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="mt-7 inline-flex items-center gap-2 rounded bg-brand-600 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-deep"
                >
                  Browse maker supplies <ArrowRight aria-hidden="true" size={17} />
                </button>
              </div>
              <div className="relative min-h-72 bg-canvas">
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

      {popular.data && popular.data.length > 0 && !initialQuery && (
        <section className="container-shell pb-12">
          <div className="rounded-sm border border-line bg-surface p-5 sm:p-8">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="display-title text-4xl">Popular right now</h2>
              </div>
              <span className="hidden items-center gap-2 text-xs font-semibold text-success-500 sm:flex">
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
            <h2 className="display-title text-4xl sm:text-5xl">
              {initialQuery ? `Results for “${initialQuery}”` : "The latest finds"}
            </h2>
            {products.data && (
              <p className="mt-2 flex items-center gap-2 text-sm text-ink-500">
                <BadgeCheck aria-hidden="true" size={16} className="text-brand-600" />
                {products.data.totalElements.toLocaleString()} verified listings
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2 rounded-sm border border-line bg-surface p-2">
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
              className="h-10 rounded-sm border-0 bg-canvas px-3 text-sm font-semibold outline-none focus:ring-2 focus:ring-brand-600"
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
              className="h-10 rounded-sm border-0 bg-canvas px-3 text-sm font-semibold outline-none focus:ring-2 focus:ring-brand-600"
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
              <div key={index} className="aspect-[0.7] animate-pulse rounded-sm bg-line" />
            ))}
          </div>
        )}
        {products.isError && (
          <div className="surface-card rounded-sm p-12 text-center">
            <h3 className="display-title text-2xl">We couldn&apos;t load the market</h3>
            <button
              type="button"
              onClick={() => void products.refetch()}
              className="mt-5 rounded bg-brand-600 px-6 py-3 text-sm font-semibold text-white hover:bg-brand-deep"
            >
              Try again
            </button>
          </div>
        )}
        {products.data?.content.length === 0 && (
          <div className="surface-card rounded-sm p-12 text-center">
            <h3 className="display-title text-2xl">No finds match that search</h3>
            <p className="mt-2 text-sm text-ink-500">Try another category, price, or search phrase.</p>
            <Link href="/" className="mt-5 inline-block text-sm font-semibold text-brand-700 underline">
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
              onClick={() => {
                setPage((value) => Math.max(0, value - 1));
                document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="rounded border border-line bg-surface px-5 py-2.5 text-sm font-semibold disabled:opacity-40"
            >
              Previous
            </button>
            <span className="rounded bg-board px-4 py-2.5 text-xs font-semibold text-white">
              {page + 1} / {products.data.totalPages}
            </span>
            <button
              type="button"
              disabled={page + 1 >= products.data.totalPages}
              onClick={() => {
                setPage((value) => value + 1);
                document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="rounded border border-line bg-surface px-5 py-2.5 text-sm font-semibold disabled:opacity-40"
            >
              Next
            </button>
          </nav>
        )}
      </section>
    </main>
  );
}
