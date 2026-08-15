"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { productService } from "@/services/productService";
import { sellerService } from "@/services/sellerService";
import { ApiError } from "@/types/api-error";
import { useState, type FormEvent } from "react";

function formatPrice(price: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(price);
}

function SellerRegistration({ onRegistered }: { onRegistered: () => void }) {
  const [storeName, setStoreName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const register = useMutation({
    mutationFn: () => sellerService.register(storeName),
    onSuccess: onRegistered,
    onError: (err) => setError(err instanceof ApiError ? err.message : "Could not register your store."),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    register.mutate();
  }

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="font-display mb-2 text-2xl font-semibold">Set up your store</h1>
      <p className="mb-6 text-sm text-[var(--color-ink-muted)]">
        Your store starts in pending review. An admin approves new sellers before listings go live.
      </p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          value={storeName}
          onChange={(event) => setStoreName(event.target.value)}
          placeholder="Store name"
          required
          className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
        />
        {error && <p className="text-sm text-[var(--color-danger)]">{error}</p>}
        <button
          type="submit"
          disabled={register.isPending}
          className="w-full rounded-md bg-[var(--color-primary)] py-2 font-medium text-white hover:bg-[var(--color-primary-dark)] disabled:opacity-60"
        >
          {register.isPending ? "Creating…" : "Create store"}
        </button>
      </form>
    </div>
  );
}

export default function SellerDashboardPage() {
  const queryClient = useQueryClient();
  const [publishError, setPublishError] = useState<string | null>(null);

  const {
    data: seller,
    isLoading: isSellerLoading,
    error: sellerError,
  } = useQuery({
    queryKey: ["seller-me"],
    queryFn: sellerService.me,
    retry: false,
  });

  const { data: products } = useQuery({
    queryKey: ["seller-products"],
    queryFn: () => productService.mine(),
    enabled: Boolean(seller),
  });

  const publish = useMutation({
    mutationFn: (productId: string) => productService.publish(productId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      setPublishError(null);
    },
    onError: (err) => {
      setPublishError(err instanceof ApiError ? err.message : "Could not publish this listing.");
    },
  });

  if (isSellerLoading) {
    return <p className="text-sm text-[var(--color-ink-muted)]">Loading…</p>;
  }

  if (!seller || sellerError instanceof ApiError) {
    return <SellerRegistration onRegistered={() => queryClient.invalidateQueries({ queryKey: ["seller-me"] })} />;
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold">{seller.storeName}</h1>
          <p className="text-sm text-[var(--color-ink-muted)]">
            Status: <span className="font-medium">{seller.status}</span> ·{" "}
            {seller.averageRating > 0 ? `${seller.averageRating.toFixed(1)} ★ average` : "No ratings yet"} ·{" "}
            {seller.totalOrders} completed orders
          </p>
        </div>
        <Link
          href="/seller/products/new"
          className="rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--color-primary-dark)]"
        >
          New listing
        </Link>
      </div>

      {seller.status !== "APPROVED" && (
        <p className="mb-6 rounded-md bg-[var(--color-bg)] p-3 text-sm text-[var(--color-ink-muted)]">
          Your store is pending admin approval. You can still draft listings, but buyers won&apos;t see them until
          your store is approved and each listing is published.
        </p>
      )}

      {publishError && <p className="mb-4 text-sm text-[var(--color-danger)]">{publishError}</p>}

      <table className="w-full text-left text-sm">
        <thead className="border-b border-[var(--color-border)] text-[var(--color-ink-muted)]">
          <tr>
            <th className="py-2">Title</th>
            <th className="py-2">Price</th>
            <th className="py-2">Stock</th>
            <th className="py-2">Status</th>
            <th className="py-2" />
          </tr>
        </thead>
        <tbody>
          {products?.content.map((product) => (
            <tr key={product.id} className="border-b border-[var(--color-border)]">
              <td className="py-2">{product.title}</td>
              <td className="font-price py-2">{formatPrice(product.price)}</td>
              <td className="py-2">{product.stockQuantity}</td>
              <td className="py-2">{product.status}</td>
              <td className="py-2 text-right">
                <div className="flex items-center justify-end gap-3">
                  <Link href={`/seller/products/${product.id}/edit`} className="text-[var(--color-ink-muted)] underline hover:text-[var(--color-ink)]">
                    Edit
                  </Link>
                  {product.status === "DRAFT" && (
                    <button
                      onClick={() => publish.mutate(product.id)}
                      className="text-[var(--color-primary)] underline"
                    >
                      Publish
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {products?.content.length === 0 && (
        <p className="mt-6 text-sm text-[var(--color-ink-muted)]">No listings yet. Create your first one.</p>
      )}
    </div>
  );
}
