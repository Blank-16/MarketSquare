"use client";

import Link from "next/link";

export default function CheckoutCancelPage() {
  return (
    <div className="mx-auto max-w-md text-center">
      <h1 className="font-display mb-3 text-3xl font-semibold">Checkout cancelled</h1>
      <p className="text-[var(--color-ink-muted)]">No charge was made. Your cart is still saved.</p>
      <Link href="/cart" className="mt-6 inline-block text-[var(--color-primary)] underline">
        Return to cart
      </Link>
    </div>
  );
}
