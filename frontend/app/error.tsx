"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/Button";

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
      <p className="eyebrow">Something went wrong</p>
      <h1 className="display-title mt-4 text-3xl">The marketplace is temporarily unavailable</h1>
      <p className="mx-auto mt-3 max-w-lg text-ink-500">
        Your cart and account are safe. Retry the request, or return to the storefront if the problem
        continues.
      </p>
      <Button onClick={reset} className="mt-7">
        Try again
      </Button>
    </main>
  );
}
