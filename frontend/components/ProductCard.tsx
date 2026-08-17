"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import type { Product } from "@/types/catalog";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useWishlist } from "@/hooks/useWishlist";

function formatPrice(price: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(price);
}

export function ProductCard({ product }: { product: Product }) {
  const email = useAuthStore((state) => state.email);
  const wishlist = useWishlist();
  const wishlisted = wishlist.isWishlisted(product.id);

  return (
    <div className="group relative block">
      {email && (
        <button
          onClick={(event) => {
            event.preventDefault();
            wishlist.toggle(product.id);
          }}
          aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
          aria-pressed={wishlisted}
          className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-surface/90 text-on-surface shadow-sm hover:text-primary transition-colors"
        >
          <Heart size={16} fill={wishlisted ? "currentColor" : "none"} className={wishlisted ? "text-primary" : ""} />
        </button>
      )}

      <Link href={`/products/${product.id}`} className="block">
        <div className="aspect-[3/4] mb-6 overflow-hidden bg-surface-container-low rounded-sm relative shadow-sm hover:shadow-md transition-shadow duration-300">
          {product.imageUrls[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.imageUrls[0]} alt={product.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/placeholder-product.jpg" alt="Product placeholder" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out" />
          )}
        </div>

        <div className="text-center">
          <p className="font-label-caps text-label-caps text-on-surface-variant mb-1 uppercase tracking-widest">{product.categoryName}</p>
          <h3 className="font-headline-sm text-headline-sm text-on-surface mb-2 font-normal group-hover:text-primary transition-colors">
            {product.title}
          </h3>
          <p className="font-body-md text-body-md text-primary">
            {formatPrice(product.price)}
          </p>
        </div>
      </Link>
    </div>
  );
}
