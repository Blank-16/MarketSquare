"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Minus, Plus, ShieldCheck, ShoppingCart, Trash2, Truck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { cartService } from "@/services/cartService";
import { useAuthStore } from "@/hooks/useAuthStore";
import { ApiError } from "@/types/api-error";
import { cartLineId } from "@/lib/commerce";

function money(value: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

export default function CartPage() {
  const queryClient = useQueryClient();
  const email = useAuthStore((state) => state.email);
  const [coupon, setCoupon] = useState("");
  const [message, setMessage] = useState<string>();
  const cart = useQuery({ queryKey: ["cart"], queryFn: cartService.getCart, enabled: Boolean(email) });
  const updateCart = (next: unknown) => queryClient.setQueryData(["cart"], next);
  const remove = useMutation({ mutationFn: cartService.removeItem, onSuccess: updateCart });
  const quantity = useMutation({
    mutationFn: ({ lineId, value }: { lineId: string; value: number }) =>
      cartService.updateQuantity(lineId, value),
    onSuccess: updateCart,
  });
  const applyCoupon = useMutation({
    mutationFn: () => cartService.applyCoupon(coupon.trim()),
    onSuccess: (next) => {
      updateCart(next);
      setMessage("Coupon applied.");
    },
    onError: (error) =>
      setMessage(error instanceof ApiError ? error.message : "Coupon could not be applied."),
  });
  const removeCoupon = useMutation({
    mutationFn: cartService.removeCoupon,
    onSuccess: (next) => {
      updateCart(next);
      setCoupon("");
      setMessage("Coupon removed.");
    },
  });

  if (!email) {
    return (
      <main className="container-shell py-20 text-center">
        <ShoppingCart className="mx-auto text-brand-600" size={48} />
        <h1 className="mt-5 text-2xl font-black">Sign in to see your cart</h1>
        <p className="mt-2 text-sm text-ink-500">Your saved cart is securely linked to your account.</p>
        <Link
          href="/login?next=/cart"
          className="mt-6 inline-flex rounded-md bg-brand-600 px-6 py-3 font-bold text-white"
        >
          Sign in
        </Link>
      </main>
    );
  }
  if (cart.isLoading)
    return (
      <main className="container-shell py-10">
        <div className="h-96 animate-pulse rounded-xl bg-slate-200" />
      </main>
    );
  if (cart.isError)
    return (
      <main className="container-shell py-20 text-center">
        <h1 className="text-2xl font-black">Your cart could not be loaded</h1>
        <button
          type="button"
          onClick={() => void cart.refetch()}
          className="mt-5 rounded-md bg-brand-600 px-5 py-2 font-bold text-white"
        >
          Try again
        </button>
      </main>
    );
  if (!cart.data?.items.length) {
    return (
      <main className="container-shell py-20 text-center">
        <ShoppingCart className="mx-auto text-brand-600" size={52} />
        <h1 className="mt-5 text-2xl font-black">Your cart is empty</h1>
        <p className="mt-2 text-sm text-ink-500">Add something you love and it will appear here.</p>
        <Link href="/" className="mt-6 inline-flex rounded-md bg-brand-600 px-6 py-3 font-bold text-white">
          Continue shopping
        </Link>
      </main>
    );
  }

  return (
    <main className="container-shell py-8">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <p className="text-xs font-bold tracking-widest text-brand-600 uppercase">Shopping bag</p>
          <h1 className="mt-1 text-3xl font-black">Your cart</h1>
        </div>
        <p className="text-sm text-ink-500">
          {cart.data.items.reduce((sum, line) => sum + line.quantity, 0)} items
        </p>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="surface-card divide-y divide-line rounded-xl" aria-label="Cart items">
          {cart.data.items.map((line) => {
            const lineId = cartLineId(line);
            return (
              <article
                key={lineId}
                className="grid grid-cols-[96px_1fr] gap-4 p-4 sm:grid-cols-[128px_1fr] sm:p-6"
              >
                <Link
                  href={`/products/${line.productId}`}
                  className="relative aspect-square overflow-hidden rounded-lg border border-line bg-surface"
                >
                  <Image
                    src={line.imageUrl ?? "/placeholder-product.webp"}
                    alt={line.title}
                    fill
                    sizes="128px"
                    className="object-contain p-2"
                  />
                </Link>
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <Link href={`/products/${line.productId}`} className="font-bold hover:text-brand-600">
                        {line.title}
                      </Link>
                      <p className="mt-1 text-xs text-ink-500">
                        {line.variantName}
                        {line.sku ? ` · SKU ${line.sku}` : ""}
                      </p>
                    </div>
                    <p className="shrink-0 font-black">{money(line.unitPrice * line.quantity)}</p>
                  </div>
                  <p className="mt-2 text-xs font-semibold text-success-500">
                    In stock · Eligible for marketplace protection
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex h-10 items-center rounded-md border border-line bg-surface">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={line.quantity <= 1 || quantity.isPending}
                        onClick={() => quantity.mutate({ lineId, value: line.quantity - 1 })}
                        className="grid h-full w-10 place-items-center disabled:opacity-30"
                      >
                        <Minus aria-hidden="true" size={16} />
                      </button>
                      <span className="min-w-9 text-center text-sm font-bold" aria-live="polite">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={line.quantity >= 99 || quantity.isPending}
                        onClick={() => quantity.mutate({ lineId, value: line.quantity + 1 })}
                        className="grid h-full w-10 place-items-center disabled:opacity-30"
                      >
                        <Plus aria-hidden="true" size={16} />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => remove.mutate(lineId)}
                      disabled={remove.isPending}
                      className="flex items-center gap-1.5 text-sm font-bold text-danger-500 hover:underline"
                    >
                      <Trash2 aria-hidden="true" size={16} /> Remove
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
          {(quantity.isError || remove.isError) && (
            <p role="alert" className="p-4 text-sm font-semibold text-danger-500">
              The cart could not be updated. Refresh and try again.
            </p>
          )}
        </section>

        <aside className="surface-card rounded-xl p-5 lg:sticky lg:top-40 sm:p-6">
          <h2 className="text-xl font-black">Price details</h2>
          <dl className="mt-5 space-y-3 border-b border-line pb-5 text-sm">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{money(cart.data.subtotal)}</dd>
            </div>
            {cart.data.discount > 0 && (
              <div className="flex justify-between font-bold text-success-500">
                <dt>Coupon discount</dt>
                <dd>−{money(cart.data.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt>Shipping</dt>
              <dd className="text-ink-500">Calculated next</dd>
            </div>
          </dl>
          <div className="flex justify-between py-5 text-lg font-black">
            <span>Cart total</span>
            <span>{money(cart.data.total)}</span>
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              applyCoupon.mutate();
            }}
            className="border-y border-line py-5"
          >
            <label htmlFor="coupon" className="text-sm font-bold">
              Have a coupon?
            </label>
            <div className="mt-2 flex">
              <input
                id="coupon"
                value={coupon}
                onChange={(event) => setCoupon(event.target.value.toUpperCase())}
                placeholder="WELCOME10"
                className="h-10 min-w-0 flex-1 rounded-l-md border border-line px-3 text-sm uppercase"
              />
              <button
                type="submit"
                disabled={!coupon.trim() || applyCoupon.isPending}
                className="rounded-r-md bg-board px-4 text-sm font-bold text-white disabled:opacity-50"
              >
                Apply
              </button>
            </div>
            {cart.data.couponCode && (
              <button
                type="button"
                onClick={() => removeCoupon.mutate()}
                className="mt-2 text-xs font-bold text-brand-600"
              >
                Remove {cart.data.couponCode}
              </button>
            )}
            {message && (
              <p
                role="status"
                className={`mt-2 text-xs font-semibold ${applyCoupon.isError ? "text-danger-500" : "text-success-500"}`}
              >
                {message}
              </p>
            )}
          </form>

          <Link
            href="/checkout"
            className="mt-5 flex h-12 items-center justify-center rounded-md bg-accent-400 px-5 font-black text-on-accent hover:bg-accent-500"
          >
            Proceed to checkout
          </Link>
          <div className="mt-5 grid gap-2 text-xs text-ink-500">
            <p className="flex items-center gap-2">
              <ShieldCheck aria-hidden="true" size={16} className="text-success-500" /> Secure Stripe
              test-mode checkout
            </p>
            <p className="flex items-center gap-2">
              <Truck aria-hidden="true" size={16} className="text-brand-600" /> Standard and express delivery
              available
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
