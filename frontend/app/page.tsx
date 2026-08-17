"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { productService } from "@/services/productService";
import { ProductCard } from "@/components/ProductCard";

export default function HomePage() {
  const [categoryId, setCategoryId] = useState<string | undefined>(undefined);
  const [searchInput, setSearchInput] = useState("");
  const [keyword, setKeyword] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(0);

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: productService.listCategories,
  });

  const { data: products, isLoading } = useQuery({
    queryKey: ["products", categoryId, keyword, page],
    queryFn: () =>
      productService.search({
        categoryId,
        q: keyword,
        page,
        size: 12,
      }),
  });

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    setKeyword(searchInput.trim() || undefined);
    setPage(0);
  }

  return (
    <main className="flex-grow">
      {/* Hero Section */}
      <section className="relative w-full h-[80vh] min-h-[600px] flex items-center justify-center bg-surface-container-low overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="Hero background" className="absolute inset-0 w-full h-full object-cover opacity-80 mix-blend-multiply" src="/hero-banner.jpg" />
        <div className="absolute inset-0 bg-gradient-to-t from-surface via-transparent to-transparent opacity-60"></div>
        <div className="relative z-10 text-center max-w-3xl px-margin-mobile md:px-margin-desktop mt-24">
          <h1 className="font-display text-4xl md:text-5xl text-on-surface mb-6 drop-shadow-sm">Handcrafted with Intent</h1>
          <p className="font-body text-lg text-on-surface-variant mb-10 max-w-xl mx-auto">
            Discover objects created slowly, sustainably, and with profound respect for natural materials.
          </p>
          <a className="inline-flex items-center justify-center px-10 py-4 bg-primary text-on-primary font-label-caps text-xs uppercase tracking-wider hover:bg-on-primary-container transition-colors duration-300" href="#collections">
            Explore Collections
          </a>
        </div>
      </section>

      {/* Product Grid Section */}
      <section className="w-full max-w-container-max mx-auto px-margin-mobile md:px-margin-desktop py-section-gap" id="collections">
        
        {/* Category Filters */}
        <div className="flex flex-wrap justify-center gap-8 md:gap-12 mb-16 border-b border-surface-variant pb-8">
          <button
            onClick={() => {
              setCategoryId(undefined);
              setPage(0);
            }}
            className={`font-label-caps text-xs uppercase tracking-widest pb-1 transition-all ${
              categoryId === undefined
                ? "text-primary border-b border-primary font-bold"
                : "text-on-surface-variant hover:text-primary border-b border-transparent hover:border-primary/30"
            }`}
          >
            All
          </button>
          {categories?.map((category) => (
            <button
              key={category.id}
              onClick={() => {
                setCategoryId(category.id);
                setPage(0);
              }}
              className={`font-label-caps text-xs uppercase tracking-widest pb-1 transition-all ${
                categoryId === category.id
                  ? "text-primary border-b border-primary font-bold"
                  : "text-on-surface-variant hover:text-primary border-b border-transparent hover:border-primary/30"
              }`}
            >
              {category.name}
            </button>
          ))}
        </div>

        {/* Search */}
        <form onSubmit={handleSearchSubmit} className="mb-12 flex justify-center gap-2">
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search listings..."
            className="w-full max-w-sm border-0 border-b border-outline-variant bg-transparent px-0 py-3 text-on-surface placeholder-on-surface-variant/50 transition-colors focus:border-primary focus:ring-0"
          />
          <button
            type="submit"
            className="font-label-caps bg-surface-container-low px-4 py-2 text-primary hover:bg-surface-container-highest uppercase tracking-widest transition-colors"
          >
            Search
          </button>
        </form>

        {/* Grid */}
        {isLoading && <p className="text-center text-sm text-on-surface-variant">Loading listings…</p>}

        {!isLoading && products?.content.length === 0 && (
          <div className="text-center py-24">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="mx-auto mb-6 h-12 w-12 text-outline-variant">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993 1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007ZM8.625 10.5a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm7.5 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
            </svg>
            <p className="font-body text-on-surface-variant">No products match these filters yet.</p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-gutter gap-y-24">
          {products?.content.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        {products && products.totalPages > 1 && (
          <div className="mt-24 flex items-center justify-center gap-4 text-sm font-label-caps uppercase tracking-widest text-on-surface-variant">
            <button
              disabled={page === 0}
              onClick={() => setPage((current) => Math.max(0, current - 1))}
              className="px-4 py-2 border border-outline hover:bg-surface-container-highest disabled:opacity-40 transition-colors"
            >
              Prev
            </button>
            <span className="px-4">
              {products.number + 1} / {products.totalPages}
            </span>
            <button
              disabled={page + 1 >= products.totalPages}
              onClick={() => setPage((current) => current + 1)}
              className="px-4 py-2 border border-outline hover:bg-surface-container-highest disabled:opacity-40 transition-colors"
            >
              Next
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
