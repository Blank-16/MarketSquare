"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Check, Heart, ShoppingBag } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useWishlist } from "@/hooks/useWishlist";
import { cartService } from "@/services/cartService";
import type { Product } from "@/types/catalog";

function money(value: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

export function ProductCard({ product, compact = false }: { product: Product; compact?: boolean }) {
  const queryClient = useQueryClient();
  const email = useAuthStore((state) => state.email);
  const wishlist = useWishlist();
  const firstVariant = product.variants.find((variant) => variant.available) ?? product.variants[0];
  const isSaved = wishlist.isWishlisted(product.id);
  const addToCart = useMutation({
    mutationFn: () => cartService.addItem(product.id, firstVariant?.id ?? null, 1),
    onSuccess: (cart) => queryClient.setQueryData(["cart"], cart),
  });
  const image = product.imageUrls[0] ?? "/placeholder-product.webp";
  const discount =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round((1 - product.price / product.compareAtPrice) * 100)
      : null;
  const wishlistButtonClass =
    "absolute top-2 right-2 z-10 grid h-9 w-9 place-items-center rounded bg-surface/95 text-ink-700 hover:text-danger-500";

  return (
    <article className="tag-card group relative flex h-full flex-col overflow-hidden">
      <div className="relative aspect-square overflow-hidden bg-canvas">
        {email ? (
          <button
            type="button"
            aria-label={isSaved ? "Remove from wishlist" : "Add to wishlist"}
            aria-pressed={isSaved}
            onClick={() => wishlist.toggle(product.id)}
            className={wishlistButtonClass}
          >
            <Heart aria-hidden="true" size={17} fill={isSaved ? "currentColor" : "none"} />
          </button>
        ) : (
          <Link
            href={`/login?next=/products/${product.id}`}
            aria-label="Sign in to add this product to your wishlist"
            className={wishlistButtonClass}
          >
            <Heart aria-hidden="true" size={17} />
          </Link>
        )}
        <Link href={`/products/${product.id}`} className="absolute inset-0" tabIndex={-1} aria-hidden="true">
          <Image
            src={image}
            alt=""
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
            className="object-cover"
          />
        </Link>
        <span className={`price-tag absolute bottom-3 left-0 ${compact ? "text-base" : "text-xl"}`}>
          {money(product.price)}
        </span>
      </div>

      <div className={`flex flex-1 flex-col ${compact ? "p-3" : "p-4"}`}>
        <p className="truncate text-xs font-semibold text-ink-500">{product.brand}</p>
        <Link
          href={`/products/${product.id}`}
          className={`${compact ? "text-sm" : "text-base"} mt-1 line-clamp-2 min-h-10 font-semibold leading-5 text-ink-950 hover:text-brand-700`}
        >
          {product.title}
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-500">
          {product.compareAtPrice && <span className="line-through">{money(product.compareAtPrice)}</span>}
          {discount && <span className="font-semibold text-success-500">Save {discount}%</span>}
          {!compact && product.variants.length > 1 && <span>{product.variants.length} options</span>}
        </div>

        {!compact && email && (
          <button
            type="button"
            disabled={!product.available || !firstVariant || addToCart.isPending}
            onClick={() => addToCart.mutate()}
            className="mt-4 flex h-10 items-center justify-center gap-2 rounded bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-deep disabled:cursor-not-allowed disabled:bg-line disabled:text-ink-500"
          >
            {addToCart.isSuccess ? (
              <Check aria-hidden="true" size={16} />
            ) : (
              <ShoppingBag aria-hidden="true" size={16} />
            )}
            {addToCart.isPending
              ? "Adding…"
              : addToCart.isSuccess
                ? "Added to cart"
                : product.available
                  ? "Add to cart"
                  : "Out of stock"}
          </button>
        )}
        {!compact && !email && (
          <Link
            href={`/products/${product.id}`}
            className="mt-4 flex h-10 items-center justify-center gap-2 rounded border border-ink-950/25 px-4 text-sm font-semibold hover:border-brand-600 hover:text-brand-700"
          >
            View options <ArrowUpRight aria-hidden="true" size={15} />
          </Link>
        )}
        {addToCart.isError && (
          <p role="alert" className="mt-2 text-xs font-semibold text-danger-500">
            Could not add this item. Please try again.
          </p>
        )}
      </div>
    </article>
  );
}
