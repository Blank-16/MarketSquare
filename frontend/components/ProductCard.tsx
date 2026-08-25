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

const imageBackgrounds: Record<string, string> = {
  "Home & Living": "bg-[#e8ece6]",
  "Jewelry & Accessories": "bg-[#f6ecdc]",
  "Art & Collectibles": "bg-[#ece9f0]",
  "Craft Supplies": "bg-[#e6eef0]",
};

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
  const image = product.imageUrls[0] ?? "/placeholder-product.jpg";
  const discount =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round((1 - product.price / product.compareAtPrice) * 100)
      : null;
  const imageBackground = imageBackgrounds[product.categoryName] ?? "bg-stone-100";

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[1.4rem] border border-ink-950/10 bg-surface shadow-card transition hover:-translate-y-1 hover:border-brand-500/40 hover:shadow-float">
      <div className={`relative aspect-square overflow-hidden ${imageBackground}`}>
        {discount && (
          <span className="absolute top-3 left-3 z-10 rounded-full bg-accent-400 px-2.5 py-1 text-[10px] font-black tracking-wide text-ink-950 uppercase shadow-sm">
            Save {discount}%
          </span>
        )}
        {email ? (
          <button
            type="button"
            aria-label={isSaved ? "Remove from wishlist" : "Add to wishlist"}
            aria-pressed={isSaved}
            onClick={() => wishlist.toggle(product.id)}
            className="absolute top-3 right-3 z-10 grid h-9 w-9 place-items-center rounded-full border border-black/5 bg-white/90 text-ink-700 shadow-sm backdrop-blur hover:scale-105 hover:text-danger-500"
          >
            <Heart aria-hidden="true" size={17} fill={isSaved ? "currentColor" : "none"} />
          </button>
        ) : (
          <Link
            href={`/login?next=/products/${product.id}`}
            aria-label="Sign in to add this product to your wishlist"
            className="absolute top-3 right-3 z-10 grid h-9 w-9 place-items-center rounded-full border border-black/5 bg-white/90 text-ink-700 shadow-sm backdrop-blur hover:scale-105 hover:text-danger-500"
          >
            <Heart aria-hidden="true" size={17} />
          </Link>
        )}
        <Link href={`/products/${product.id}`} className="absolute inset-0">
          <Image
            src={image}
            alt={product.title}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        </Link>
      </div>

      <div className={`flex flex-1 flex-col ${compact ? "p-3.5" : "p-4"}`}>
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-[10px] font-black tracking-[0.14em] text-brand-700 uppercase">
            {product.brand}
          </p>
          {!compact && product.variants.length > 1 && (
            <span className="shrink-0 rounded-full bg-canvas px-2 py-1 text-[9px] font-bold text-ink-500">
              {product.variants.length} options
            </span>
          )}
        </div>
        <Link
          href={`/products/${product.id}`}
          className={`${compact ? "mt-1 text-sm" : "mt-2 text-[15px]"} line-clamp-2 min-h-10 font-bold leading-5 text-ink-950 hover:text-brand-600`}
        >
          {product.title}
        </Link>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className={`${compact ? "text-base" : "text-xl"} font-black tracking-tight`}>
            {money(product.price)}
          </span>
          {product.compareAtPrice && (
            <span className="text-xs text-ink-500 line-through">{money(product.compareAtPrice)}</span>
          )}
        </div>
        {!compact && (
          <p className="mt-1 flex items-center gap-1.5 text-[10px] font-semibold text-success-500">
            <Check aria-hidden="true" size={13} strokeWidth={3} /> In stock · protected checkout
          </p>
        )}

        {!compact && email && (
          <button
            type="button"
            disabled={!product.available || !firstVariant || addToCart.isPending}
            onClick={() => addToCart.mutate()}
            className="mt-4 flex h-10 items-center justify-center gap-2 rounded-full bg-ink-950 px-4 text-xs font-black text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-stone-300"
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
            className="mt-4 flex h-10 items-center justify-center gap-2 rounded-full border border-ink-950/15 px-4 text-xs font-black hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700"
          >
            View options <ArrowUpRight aria-hidden="true" size={15} />
          </Link>
        )}
        {addToCart.isError && (
          <p role="alert" className="mt-2 text-[10px] font-bold text-danger-500">
            Could not add this item. Please try again.
          </p>
        )}
      </div>
    </article>
  );
}
