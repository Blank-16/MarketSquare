"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, type CSSProperties } from "react";
import { ProductCard } from "@/components/ProductCard";
import { RecentlyViewed } from "@/components/RecentlyViewed";
import { ButtonLink } from "@/components/ui/Button";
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

const heroLines = [
  {
    text: "Lamps thrown by hand",
    src: "/images/catalog/ceramic-lamp.webp",
    alt: "Sculpted ceramic table lamp",
    slug: "home-living",
    label: "home and living",
  },
  {
    text: "Linens woven slowly",
    src: "/images/catalog/organic-bedding.webp",
    alt: "Organic cotton bedding",
    slug: "home-living",
    label: "linens",
  },
  {
    text: "Gold shaped small",
    src: "/images/catalog/gold-hoops.webp",
    alt: "Gold hoop earrings",
    slug: "jewelry-accessories",
    label: "jewelry",
  },
] as const;

const assurances = [
  ["Independent stores", "one checkout"],
  ["Protected payments", "secured by Stripe"],
  ["Tracked delivery", "standard or express"],
  ["30-day returns", "requested from Orders"],
] as const;

const filterSelectClass =
  "h-10 cursor-pointer rounded-none border-0 border-b border-line bg-transparent pr-6 text-base text-ink-950 hover:border-brand-500";

const pagerButtonClass =
  "rounded-md border border-line px-5 py-2 text-base hover:border-brand-500 disabled:opacity-40";

const PAGE_SIZE = 20;

interface CollectionRow {
  id: string;
  slug?: string;
  name: string;
  detail: string;
}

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

  const collectionRows: CollectionRow[] = [
    { id: "all", name: "Shop all", detail: "Every listing in the market" },
    ...(categories.data ?? []).map((category) => ({
      id: category.id,
      slug: category.slug,
      name: category.name,
      detail: (categoryVisuals[category.slug] ?? fallbackCategory).detail,
    })),
  ];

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
          <section className="container-shell pt-14 pb-12 sm:pt-24">
            <h1 className="display-title max-w-6xl text-[clamp(2.75rem,8.2vw,7.25rem)]">
              {heroLines.map((line, index) => (
                <span key={line.text} className="rise-line" style={{ "--i": index } as CSSProperties}>
                  <span>
                    {line.text}.{" "}
                    <Link
                      href={`/?category=${line.slug}#catalog`}
                      aria-label={`Shop ${line.label}`}
                      className="group/chip relative inline-block h-[0.74em] w-[1.5em] overflow-hidden rounded-full bg-canvas-2 align-[-0.05em] transition-[width] duration-500 ease-out hover:w-[2.3em] focus-visible:w-[2.3em]"
                    >
                      <Image
                        src={line.src}
                        alt=""
                        fill
                        priority={index === 0}
                        sizes="(max-width: 1024px) 25vw, 14vw"
                        className="object-cover"
                      />
                    </Link>
                  </span>
                </span>
              ))}
            </h1>
            <div className="mt-12 grid gap-8 border-t border-line pt-8 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:gap-16">
              <p className="prose-serif text-ink-700">
                Independent makers run their own storefronts here. You check out once, every order is tracked,
                and anything that is not right can go back within 30 days.
              </p>
              <div className="flex flex-col items-start gap-4">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  <ButtonLink href="#catalog">Browse the latest finds</ButtonLink>
                  <Link
                    href="/register"
                    className="text-base underline underline-offset-4 hover:text-brand-700"
                  >
                    Open a storefront
                  </Link>
                </div>
                <p className="text-[0.9375rem] text-ink-500">
                  First order of $25 or more: use <span className="font-medium text-ink-950">WELCOME10</span>{" "}
                  for 10% off.
                </p>
              </div>
            </div>
          </section>

          <ul
            aria-label="Shopping assurances"
            className="container-shell flex flex-wrap gap-x-10 gap-y-2 border-y border-line py-4 text-base"
          >
            {assurances.map(([title, detail]) => (
              <li key={title}>
                <span className="font-medium">{title}</span> <span className="text-ink-500">{detail}</span>
              </li>
            ))}
          </ul>

          <section id="categories" className="container-shell scroll-mt-40 py-20">
            <h2 className="display-title text-4xl sm:text-5xl">Collections</h2>
            <ul className="mt-10 border-t border-line">
              {collectionRows.map((row) => {
                const selected = categorySlug === row.slug;
                const image = row.slug
                  ? (categoryVisuals[row.slug] ?? fallbackCategory).image
                  : "/images/catalog/ceramic-lamp.webp";
                return (
                  <li key={row.id} className="border-b border-line">
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => update({ category: row.slug })}
                      className="group flex w-full items-center gap-5 py-4 text-left transition-[padding] duration-300 hover:pl-2 sm:gap-8"
                    >
                      <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-sm bg-canvas-2 sm:h-20 sm:w-20">
                        <Image
                          src={image}
                          alt=""
                          fill
                          sizes="80px"
                          className="object-cover transition-transform duration-500 group-hover:scale-110"
                        />
                      </span>
                      <span
                        className={`display-title text-3xl sm:text-5xl ${selected ? "text-brand-700" : ""}`}
                      >
                        {row.name}
                      </span>
                      <span className="serif ml-auto hidden text-lg text-ink-500 italic md:block">
                        {row.detail}
                      </span>
                      {selected && (
                        <Check
                          aria-label="Selected"
                          size={20}
                          className="ml-auto shrink-0 text-brand-700 md:ml-4"
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}

      {!searchQuery && <RecentlyViewed />}

      {popular.data && popular.data.length > 0 && !searchQuery && (
        <section className="container-shell pb-20">
          <h2 className="display-title text-4xl sm:text-5xl">Popular right now</h2>
          <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-6">
            {popular.data.map((product) => (
              <ProductCard key={product.id} product={product} compact />
            ))}
          </div>
        </section>
      )}

      <section id="catalog" className={`container-shell scroll-mt-40 pb-20 ${searchQuery ? "pt-12" : ""}`}>
        <div className="mb-10 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="display-title text-4xl sm:text-5xl">
              {searchQuery ? `Results for “${searchQuery}”` : "The latest finds"}
            </h2>
            {products.data && (
              <p className="serif mt-2 text-lg text-ink-500">
                {products.data.totalElements.toLocaleString()} listings
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-6">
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
              className={filterSelectClass}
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
              className={filterSelectClass}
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
            className="grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
          >
            {Array.from({ length: 10 }, (_, index) => (
              <ProductCardSkeleton key={index} />
            ))}
          </div>
        )}
        {products.isError && (
          <div className="border-y border-line py-14">
            <h3 className="display-title text-3xl">The market did not load</h3>
            <p className="serif mt-2 text-lg text-ink-700">Check your connection, then try again.</p>
            <button
              type="button"
              onClick={() => void products.refetch()}
              className="mt-5 h-11 rounded-md bg-primary px-6 text-base font-medium text-on-primary hover:bg-primary-hover"
            >
              Try again
            </button>
          </div>
        )}
        {products.data?.content.length === 0 && (
          <div className="border-y border-line py-14">
            <h3 className="display-title text-3xl">Nothing matches that search</h3>
            <p className="serif mt-2 text-lg text-ink-700">
              Try another category, price range or search phrase.
            </p>
            <Link
              href="/"
              className="mt-5 inline-block text-base underline underline-offset-4 hover:text-brand-700"
            >
              Clear all filters
            </Link>
          </div>
        )}
        <div
          className={`grid grid-cols-2 gap-x-5 gap-y-12 transition-opacity sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 ${products.isPlaceholderData ? "opacity-60" : ""}`}
        >
          {products.data?.content.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
        {products.data && products.data.totalPages > 1 && (
          <nav
            aria-label="Catalog pages"
            className="mt-16 flex items-center justify-center gap-5 border-t border-line pt-8"
          >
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
            <span className="text-base text-ink-500 tabular-nums">
              Page {page + 1} of {products.data.totalPages}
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
