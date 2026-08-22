"use client";

import Link from "next/link";

export default function CheckoutCancelPage() {
  return (
    <main className="container-shell py-20 text-center">
      <h1 className="text-3xl font-black">Checkout cancelled</h1>
      <p className="mt-3 text-ink-500">
        No charge was made. If the order appears in your history, it will expire automatically.
      </p>
      <Link href="/cart" className="mt-6 inline-flex rounded-md bg-brand-600 px-6 py-3 font-bold text-white">
        Return to cart
      </Link>
    </main>
  );
}
