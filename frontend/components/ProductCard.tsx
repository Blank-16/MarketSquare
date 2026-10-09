"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Heart } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Button, ButtonLink } from "@/components/ui/Button";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useWishlist } from "@/hooks/useWishlist";
import { toast } from "@/hooks/useToast";
import { LOW_STOCK_THRESHOLD, formatMoney } from "@/lib/commerce";
import { ApiError } from "@/types/api-error";
import { cartService } from "@/services/cartService";
import { productService } from "@/services/productService";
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
  // Warm the detail cache on hover or focus so the product page usually opens without a request wait.
  const prefetchDetail = () =>
    void queryClient.prefetchQuery({
      queryKey: ["product", product.id],
      queryFn: () => productService.getById(product.id),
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
    "absolute top-2.5 right-2.5 z-10 grid h-9 w-9 place-items-center rounded-full bg-surface/90 text-ink-700 hover:text-danger-500";
  const status = soldOut
    ? { text: "Sold out", className: "text-ink-500" }
    : lowStock !== null
      ? { text: `Only ${lowStock} left`, className: "text-amber-700" }
      : null;

  return (
    <article
      className="group relative flex h-full flex-col"
      onPointerEnter={prefetchDetail}
      onFocus={prefetchDetail}
    >
      <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-canvas-2">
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
            className={`object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03] ${soldOut ? "opacity-60 saturate-50" : ""}`}
          />
        </Link>
      </div>

      <div className="flex flex-1 flex-col pt-3">
        <p className="truncate text-[0.9375rem] text-ink-500">{product.brand}</p>
        <Link
          href={`/products/${product.id}`}
          className={`serif ${compact ? "text-base" : "text-lg"} mt-0.5 line-clamp-2 leading-snug text-ink-950 hover:text-brand-700 hover:underline hover:underline-offset-4`}
        >
          {product.title}
        </Link>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-2 text-base tabular-nums">
          <span className="font-medium">{formatMoney(product.price)}</span>
          {product.compareAtPrice && product.compareAtPrice > product.price && (
            <span className="text-sm text-ink-500 line-through">{formatMoney(product.compareAtPrice)}</span>
          )}
          {discount && <span className="text-sm text-success-500">{discount}% off</span>}
        </p>
        {(status || (purchaseLimit !== null && !compact)) && (
          <p className="mt-1 text-sm text-ink-500">
            {status && <span className={status.className}>{status.text}</span>}
            {status && purchaseLimit !== null && !compact && ", "}
            {purchaseLimit !== null && !compact && `limit ${purchaseLimit} per order`}
          </p>
        )}

        {!compact && email && (
          <Button
            variant="ghost"
            size="sm"
            disabled={!product.available || !firstVariant || addToCart.isPending}
            onClick={() => addToCart.mutate()}
            className="mt-4 w-full"
          >
            {addToCart.isSuccess && <Check aria-hidden="true" size={16} />}
            {addToCart.isPending
              ? "Adding"
              : addToCart.isSuccess
                ? "Added to cart"
                : product.available
                  ? "Add to cart"
                  : "Out of stock"}
          </Button>
        )}
        {!compact && !email && (
          <ButtonLink href={`/products/${product.id}`} variant="ghost" size="sm" className="mt-4 w-full">
            View options
          </ButtonLink>
        )}
        {addToCart.isError && (
          <p role="alert" className="mt-2 text-sm text-danger-500">
            Could not add this item. Try again.
          </p>
        )}
      </div>
    </article>
  );
}
