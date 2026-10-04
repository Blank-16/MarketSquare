"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Heart, ShoppingCart, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { cartService } from "@/services/cartService";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useWishlist } from "@/hooks/useWishlist";

function money(value: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

export default function WishlistPage() {
  const email = useAuthStore((state) => state.email);
  const wishlist = useWishlist();
  const queryClient = useQueryClient();
  const addToCart = useMutation({
    mutationFn: (productId: string) => cartService.addItem(productId, null, 1),
    onSuccess: (cart) => queryClient.setQueryData(["cart"], cart),
  });

  if (!email)
    return (
      <main className="container-shell py-20 text-center">
        <Heart className="mx-auto text-danger-500" size={48} />
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">Sign in to save favorites</h1>
        <Link
          href="/login?next=/wishlist"
          className="mt-5 inline-flex rounded-full bg-primary px-6 py-3 font-semibold text-on-primary"
        >
          Sign in
        </Link>
      </main>
    );
  if (!wishlist.items.length)
    return (
      <main className="container-shell py-20 text-center">
        <Heart className="mx-auto text-danger-500" size={48} />
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">Your wishlist is empty</h1>
        <p className="mt-2 text-sm text-ink-500">Tap the heart on any product to save it for later.</p>
        <Link href="/" className="mt-5 inline-block font-semibold text-brand-600">
          Explore the catalog
        </Link>
      </main>
    );

  return (
    <main className="container-shell py-8">
      <div className="mb-6">
        <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Saved for later</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Your wishlist</h1>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {wishlist.items.map((item) => (
          <article key={item.productId} className="surface-card flex flex-col overflow-hidden rounded-xl">
            <Link href={`/products/${item.productId}`} className="relative aspect-square bg-surface">
              <Image
                src={item.imageUrl ?? "/placeholder-product.webp"}
                alt={item.title}
                fill
                sizes="(max-width: 640px) 50vw, 20vw"
                className="object-contain p-4"
              />
            </Link>
            <div className="flex flex-1 flex-col p-4">
              <Link
                href={`/products/${item.productId}`}
                className="line-clamp-2 min-h-10 text-sm font-semibold hover:text-brand-600"
              >
                {item.title}
              </Link>
              <p className="mt-3 text-lg font-semibold tracking-tight">{money(item.price)}</p>
              <p
                className={`mt-1 text-xs font-semibold ${item.inStock ? "text-success-500" : "text-danger-500"}`}
              >
                {item.inStock ? "In stock" : "Out of stock"}
              </p>
              <button
                type="button"
                onClick={() => addToCart.mutate(item.productId)}
                disabled={!item.inStock || addToCart.isPending}
                className="mt-4 flex h-10 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-on-primary disabled:bg-slate-300"
              >
                <ShoppingCart aria-hidden="true" size={16} /> Add to cart
              </button>
              <button
                type="button"
                onClick={() => wishlist.toggle(item.productId)}
                className="mt-3 flex items-center justify-center gap-1 text-xs font-semibold text-danger-500"
              >
                <Trash2 aria-hidden="true" size={14} /> Remove
              </button>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
