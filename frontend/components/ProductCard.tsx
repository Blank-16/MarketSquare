"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Check, Heart, ShoppingBag } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useWishlist } from "@/hooks/useWishlist";
import { toast } from "@/hooks/useToast";
import { LOW_STOCK_THRESHOLD, formatMoney } from "@/lib/commerce";
import { ApiError } from "@/types/api-error";
import { cartService } from "@/services/cartService";
import type { Product } from "@/types/catalog";

export function ProductCard({ product, compact = false }: { product: Product; compact?: boolean }) {
  const queryClient = useQueryClient();
  const email = useAuthStore((state) => state.email);
  const wishlist = useWishlist();
  const firstVariant = product.variants.find((variant) => variant.available) ?? product.variants[0];
  const isSaved = wishlist.isWishlisted(product.id);
  const addToCart = useMutation({
    mutationFn: () => cartService.addItem(product.id, firstVariant?.id ?? null, 1),
    onSuccess: (cart) => {
      queryClient.setQueryData(["cart"], cart);
      toast.success(`Added "${product.title}" to cart.`, "Cart Updated");
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : "Could not add this item to cart.";
      toast.warning(msg, "Inventory Notice");
    },
  });
  const image = product.imageUrls[0] ?? "/placeholder-product.webp";
  const discount =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round((1 - product.price / product.compareAtPrice) * 100)
      : null;
  const soldOut = !product.available;
  const lowStock =
    !soldOut &&
    firstVariant !== undefined &&
    firstVariant.available &&
    firstVariant.stockQuantity <= LOW_STOCK_THRESHOLD
      ? firstVariant.stockQuantity
      : null;
  const purchaseLimit = product.maxOrderQuantity ? product.maxOrderQuantity : null;
  const wishlistButtonClass =
    "glass-strong absolute top-3 right-3 z-10 grid h-9 w-9 place-items-center rounded-full text-ink-700 hover:scale-105 hover:text-danger-500";

  return (
    <article className="tag-card group relative flex h-full flex-col overflow-hidden rounded-2xl">
      <div className="relative aspect-[4/5] overflow-hidden bg-canvas-2">
        {email ? (
          <button
            type="button"
            aria-label={isSaved ? "Remove from wishlist" : "Add to wishlist"}
            aria-pressed={isSaved}
            onClick={() => wishlist.toggle(product.id)}
            className={wishlistButtonClass}
          >
            <Heart aria-hidden="true" size={16} fill={isSaved ? "currentColor" : "none"} />
          </button>
        ) : (
          <Link
            href={`/login?next=/products/${product.id}`}
            aria-label="Sign in to add this product to your wishlist"
            className={wishlistButtonClass}
          >
            <Heart aria-hidden="true" size={16} />
          </Link>
        )}
        <Link href={`/products/${product.id}`} className="absolute inset-0" tabIndex={-1} aria-hidden="true">
          <Image
            src={image}
            alt=""
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
            className={`object-cover transition-transform duration-500 ease-out group-hover:scale-105 ${soldOut ? "opacity-60 saturate-50" : ""}`}
          />
        </Link>
        <div className="pointer-events-none absolute top-3 left-3 flex max-w-[70%] flex-wrap gap-1.5">
          {discount && <Badge tone="accent">{discount}% off</Badge>}
          {soldOut && <Badge tone="muted">Sold out</Badge>}
          {lowStock !== null && <Badge tone="warn">Only {lowStock} left</Badge>}
          {purchaseLimit !== null && !compact && <Badge tone="info">Limit {purchaseLimit}</Badge>}
        </div>
      </div>

      <div className={`flex flex-1 flex-col ${compact ? "p-3.5" : "p-4"}`}>
        <p className="truncate text-[11px] font-semibold tracking-wider text-ink-500 uppercase">
          {product.brand}
        </p>
        <Link
          href={`/products/${product.id}`}
          className={`${compact ? "text-sm" : "text-base"} mt-1 line-clamp-2 min-h-10 leading-5 font-medium tracking-tight text-ink-950 hover:text-brand-700`}
        >
          {product.title}
        </Link>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span
            className={`${compact ? "text-base" : "text-lg"} font-semibold tracking-tight text-ink-950 tabular-nums`}
          >
            {formatMoney(product.price)}
          </span>
          {product.compareAtPrice && product.compareAtPrice > product.price && (
            <span className="text-xs text-ink-500 line-through tabular-nums">
              {formatMoney(product.compareAtPrice)}
            </span>
          )}
          {!compact && product.variants.length > 1 && (
            <span className="ml-auto text-xs text-ink-500">{product.variants.length} options</span>
          )}
        </div>

        {!compact && email && (
          <button
            type="button"
            disabled={!product.available || !firstVariant || addToCart.isPending}
            onClick={() => addToCart.mutate()}
            className="mt-4 flex h-10 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-on-primary hover:bg-primary-hover hover:shadow-glow disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-ink-500 disabled:shadow-none"
          >
            {addToCart.isSuccess ? (
              <Check aria-hidden="true" size={16} />
            ) : (
              <ShoppingBag aria-hidden="true" size={16} />
            )}
            {addToCart.isPending
              ? "Adding"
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
            className="mt-4 flex h-10 items-center justify-center gap-2 rounded-full border border-teal-500/25 px-4 text-sm font-medium text-ink-950 hover:border-brand-500 hover:text-brand-700 dark:border-slate-600/50"
          >
            View options <ArrowUpRight aria-hidden="true" size={15} />
          </Link>
        )}
        {addToCart.isError && (
          <p role="alert" className="mt-2 text-xs font-medium text-danger-500">
            Could not add this item. Please try again.
          </p>
        )}
      </div>
    </article>
  );
}
