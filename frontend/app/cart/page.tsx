"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { cartService } from "@/services/cartService";
import { orderService } from "@/services/orderService";
import { ApiError } from "@/types/api-error";
import { useState } from "react";

function formatPrice(price: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(price);
}

export default function CartPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const { data: cart, isLoading } = useQuery({
    queryKey: ["cart"],
    queryFn: cartService.getCart,
  });

  const removeItem = useMutation({
    mutationFn: (productId: string) => cartService.removeItem(productId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cart"] }),
  });

  const checkout = useMutation({
    mutationFn: orderService.checkout,
    onSuccess: (order) => {
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      if (order.checkoutUrl) {
        window.location.href = order.checkoutUrl;
      } else {
        router.push("/orders");
      }
    },
    onError: (err) => {
      setCheckoutError(err instanceof ApiError ? err.message : "Checkout failed. Please try again.");
    },
  });

  if (isLoading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <p className="text-body-md text-on-surface-variant">Loading your cart…</p>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="mx-auto flex max-w-container-max flex-col items-center justify-center px-margin-mobile py-24 text-center md:px-margin-desktop">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={1.5}
          stroke="currentColor"
          className="mb-6 h-16 w-16 text-outline-variant"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993 1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007ZM8.625 10.5a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm7.5 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z"
          />
        </svg>

        <h3 className="font-headline-md mb-4 text-3xl text-on-surface">Your cart is empty</h3>
        <p className="font-body-md mb-8 text-on-surface-variant">Discover our collection of handcrafted goods.</p>
        <Link
          href="/"
          className="font-label-caps border border-outline px-8 py-4 text-xs tracking-widest uppercase text-on-surface transition-colors hover:bg-surface-container-highest"
        >
          Continue Browsing
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-container-max px-margin-mobile py-12 md:px-margin-desktop">
      <header className="mb-16">
        <h1 className="font-display text-4xl text-primary md:text-5xl">Your Cart</h1>
      </header>

      <div className="relative grid grid-cols-1 gap-gutter lg:grid-cols-12 lg:gap-16">
        {/* Left Column: Cart Items */}
        <div className="flex flex-col gap-12 lg:col-span-8">
          {cart.items.map((line) => (
            <div
              key={line.productId}
              className="relative flex flex-col gap-8 border-b border-outline-variant/50 pb-12 sm:flex-row"
            >
              <div className="h-64 w-full shrink-0 overflow-hidden rounded-sm bg-surface-container shadow-[0_20px_40px_rgba(45,41,38,0.06)] sm:h-48 sm:w-48 flex items-center justify-center">
                <span className="text-on-surface-variant/30 font-display text-xs uppercase tracking-widest text-center px-4">Artisan Goods</span>
              </div>
              <div className="flex flex-grow flex-col justify-between">
                <div>
                  <div className="mb-2 flex items-start justify-between">
                    <h2 className="font-headline-sm text-2xl text-on-surface">{line.title}</h2>
                    <p className="font-body text-lg text-primary">{formatPrice(line.unitPrice)}</p>
                  </div>
                  <p className="font-body-sm mb-6 text-on-surface-variant text-sm">
                    Beautifully crafted by our community of makers.
                  </p>
                </div>
                <div className="mt-4 flex items-end justify-between">
                  <div className="flex w-max items-center border-b border-outline-variant pb-1">
                    <button className="px-2 py-1 text-on-surface-variant hover:text-primary" disabled>
                      <span className="text-xl leading-none">-</span>
                    </button>
                    <span className="font-body-md px-4">{line.quantity}</span>
                    <button className="px-2 py-1 text-on-surface-variant hover:text-primary" disabled>
                      <span className="text-xl leading-none">+</span>
                    </button>
                  </div>
                  <button
                    onClick={() => removeItem.mutate(line.productId)}
                    className="font-label-caps border-b border-transparent pb-1 text-xs tracking-widest uppercase text-on-surface-variant transition-colors hover:border-error hover:text-error"
                  >
                    {removeItem.isPending ? "Removing..." : "Remove"}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Right Column: Order Summary */}
        <div className="relative mt-12 lg:col-span-4 lg:mt-0">
          {/* Sticky Container for Desktop */}
          <div className="sticky top-[120px] bg-surface-container-low p-8 shadow-[0_30px_60px_rgba(45,41,38,0.04)]">
            <h3 className="font-headline-sm mb-8 border-b border-outline-variant/30 pb-4 text-2xl text-primary">
              Order Summary
            </h3>
            <div className="font-body-md mb-8 flex flex-col gap-4 text-on-surface-variant">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="text-on-surface">{formatPrice(cart.total)}</span>
              </div>
              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="text-sm italic">Calculated at checkout</span>
              </div>
            </div>
            <div className="mb-10 flex items-end justify-between border-t border-outline-variant/50 pt-6">
              <span className="font-body text-lg text-on-surface">Total</span>
              <span className="font-headline-md text-3xl text-primary">{formatPrice(cart.total)}</span>
            </div>

            {checkoutError && <p className="mb-4 text-sm text-error">{checkoutError}</p>}

            <button
              onClick={() => checkout.mutate()}
              disabled={checkout.isPending}
              className="font-label-caps w-full bg-primary px-6 py-5 text-xs tracking-widest uppercase text-on-primary shadow-sm transition-colors hover:bg-surface-tint disabled:opacity-60"
            >
              {checkout.isPending ? "Redirecting..." : "Checkout"}
            </button>
            <p className="font-body-sm mt-6 flex items-center justify-center gap-2 text-center text-sm text-on-surface-variant">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="h-4 w-4"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z"
                />
              </svg>
              Secure Checkout
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
