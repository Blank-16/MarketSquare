"use client";

import { useQueries } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ProductCard } from "@/components/ProductCard";
import { readRecentlyViewed } from "@/lib/recentlyViewed";
import { productService } from "@/services/productService";
import type { Product } from "@/types/catalog";

/** Renders nothing until the visitor has viewed a product, so new visitors see no empty block. */
export function RecentlyViewed() {
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => setIds(readRecentlyViewed()), []);

  const results = useQueries({
    queries: ids.map((id) => ({
      queryKey: ["product", id],
      queryFn: () => productService.getById(id),
      retry: false,
    })),
  });

  const products = results
    .map((result) => result.data)
    .filter((product): product is Product => product !== undefined);

  if (products.length === 0) return null;

  return (
    <section className="container-shell pb-20" aria-labelledby="recently-viewed-heading">
      <h2 id="recently-viewed-heading" className="display-title text-4xl sm:text-5xl">
        Recently viewed
      </h2>
      <div className="scrollbar-none mt-8 flex gap-5 overflow-x-auto pb-2">
        {products.map((product) => (
          <div key={product.id} className="w-44 shrink-0 sm:w-52">
            <ProductCard product={product} compact />
          </div>
        ))}
      </div>
    </section>
  );
}
