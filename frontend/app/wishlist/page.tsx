"use client";

import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useWishlist } from "@/hooks/useWishlist";
import { cartService } from "@/services/cartService";

function formatPrice(price: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(price);
}

export default function WishlistPage() {
  const wishlist = useWishlist();
  const queryClient = useQueryClient();

  const addToCart = useMutation({
    mutationFn: (productId: string) => cartService.addItem(productId, 1),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cart"] }),
  });

  if (wishlist.items.length === 0) {
    return (
      <div>
        <h1 className="font-display mb-2 text-3xl font-semibold">Your wishlist</h1>
        <p className="text-sm text-[var(--color-ink-muted)]">
          Nothing saved yet.{" "}
          <Link href="/" className="text-[var(--color-primary)] underline">
            Browse listings
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="font-display mb-6 text-3xl font-semibold">Your wishlist</h1>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {wishlist.items.map((item) => (
          <div
            key={item.productId}
            className="overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]"
          >
            <Link href={`/products/${item.productId}`} className="block aspect-square bg-[var(--color-bg)]">
              {item.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.imageUrl} alt={item.title} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-sm text-[var(--color-ink-muted)]">
                  No image yet
                </div>
              )}
            </Link>

            <div className="space-y-2 p-4">
              <Link href={`/products/${item.productId}`} className="font-display block text-lg hover:text-[var(--color-primary)]">
                {item.title}
              </Link>
              <p className="font-price text-[var(--color-primary-dark)]">{formatPrice(item.price)}</p>

              {!item.inStock && <p className="text-xs text-[var(--color-danger)]">Currently out of stock</p>}

              <div className="flex gap-3 pt-1 text-sm">
                <button
                  onClick={() => addToCart.mutate(item.productId)}
                  disabled={!item.inStock || addToCart.isPending}
                  className="rounded-md bg-[var(--color-primary)] px-3 py-1.5 text-white hover:bg-[var(--color-primary-dark)] disabled:opacity-60"
                >
                  Add to cart
                </button>
                <button
                  onClick={() => wishlist.toggle(item.productId)}
                  className="text-[var(--color-ink-muted)] hover:text-[var(--color-danger)]"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
