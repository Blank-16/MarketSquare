"use client";

import { useEffect } from "react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled storefront error", error);
  }, [error]);

  return (
    <main className="container-shell py-24 text-center">
      <p className="text-sm font-black tracking-widest text-danger-500 uppercase">Something went wrong</p>
      <h1 className="mt-3 text-3xl font-black">The marketplace is temporarily unavailable</h1>
      <p className="mx-auto mt-3 max-w-lg text-ink-500">
        Your cart and account are safe. Retry the request, or return to the storefront if the problem
        continues.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-7 rounded-md bg-brand-600 px-6 py-3 font-bold text-white hover:bg-brand-deep"
      >
        Try again
      </button>
    </main>
  );
}
