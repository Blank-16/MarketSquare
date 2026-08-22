"use client";

import { Heart, ShoppingCart } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useWishlist } from "@/hooks/useWishlist";
import { cartService } from "@/services/cartService";
import type { Product } from "@/types/catalog";

function money(value: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

export function ProductCard({ product }: { product: Product }) {
  const queryClient = useQueryClient();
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

  return (
    <article className="group surface-card relative flex h-full flex-col overflow-hidden rounded-lg transition hover:-translate-y-0.5 hover:shadow-float">
      {discount && (
        <span className="absolute top-3 left-3 z-10 rounded bg-success-500 px-2 py-1 text-xs font-bold text-white">
          -{discount}%
        </span>
      )}
      <button
        type="button"
        aria-label={isSaved ? "Remove from wishlist" : "Add to wishlist"}
        onClick={() => wishlist.toggle(product.id)}
        className="absolute top-2 right-2 z-10 rounded-full bg-white/95 p-2 text-ink-700 shadow hover:text-danger-500"
      >
        <Heart aria-hidden="true" size={18} fill={isSaved ? "currentColor" : "none"} />
      </button>
      <Link href={`/products/${product.id}`} className="relative aspect-square overflow-hidden bg-white">
        <Image
          src={image}
          alt={product.title}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
          className="object-contain p-5 transition-transform duration-300 group-hover:scale-105"
        />
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-semibold tracking-wide text-ink-500 uppercase">{product.brand}</p>
        <Link
          href={`/products/${product.id}`}
          className="mt-1 line-clamp-2 min-h-10 text-sm font-semibold text-ink-950 hover:text-brand-600"
        >
          {product.title}
        </Link>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-lg font-black">{money(product.price)}</span>
          {product.compareAtPrice && (
            <span className="text-sm text-ink-500 line-through">{money(product.compareAtPrice)}</span>
          )}
        </div>
        <p className="mt-1 text-xs text-ink-500">Local currency available at secure checkout</p>
        <button
          type="button"
          disabled={!product.available || !firstVariant || addToCart.isPending}
          onClick={() => addToCart.mutate()}
          className="mt-4 flex h-10 items-center justify-center gap-2 rounded-md bg-brand-600 px-4 text-sm font-bold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <ShoppingCart aria-hidden="true" size={17} />
          {addToCart.isPending ? "Adding…" : product.available ? "Add to cart" : "Out of stock"}
        </button>
      </div>
    </article>
  );
}
