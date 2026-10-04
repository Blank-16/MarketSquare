"use client";

import Link from "next/link";

export default function CheckoutCancelPage() {
  return (
    <main className="container-shell py-20 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Checkout cancelled</h1>
      <p className="mt-3 text-ink-500">
        No charge was made. If the order appears in your history, it will expire automatically.
      </p>
      <Link
        href="/cart"
        className="mt-6 inline-flex rounded-full bg-primary px-6 py-3 font-semibold text-on-primary"
      >
        Return to cart
      </Link>
    </main>
  );
}
