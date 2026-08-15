"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { orderService } from "@/services/orderService";

function formatPrice(price: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(price);
}

const STATUS_STYLES: Record<string, string> = {
  PENDING: "text-[var(--color-gold)]",
  CONFIRMED: "text-[var(--color-primary)]",
  CANCELLED: "text-[var(--color-danger)]",
  DELIVERED: "text-[var(--color-primary-dark)]",
};

export default function OrdersPage() {
  const { data: orders, isLoading } = useQuery({
    queryKey: ["orders"],
    queryFn: () => orderService.list(),
  });

  if (isLoading) {
    return <p className="text-sm text-[var(--color-ink-muted)]">Loading your orders…</p>;
  }

  if (!orders || orders.content.length === 0) {
    return (
      <div>
        <h1 className="font-display mb-2 text-3xl font-semibold">Your orders</h1>
        <p className="text-sm text-[var(--color-ink-muted)]">You haven&apos;t placed any orders yet.</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      <h1 className="font-display mb-6 text-3xl font-semibold">Your orders</h1>

      <ul className="space-y-4">
        {orders.content.map((order) => (
          <li key={order.id} className="rounded-lg border border-[var(--color-border)] p-4">
            <div className="flex items-center justify-between">
              <span className="font-price text-sm text-[var(--color-ink-muted)]">
                #{order.id.slice(0, 8)}
              </span>
              <span className={`text-sm font-medium ${STATUS_STYLES[order.status] ?? ""}`}>{order.status}</span>
            </div>

            <ul className="mt-3 space-y-1 text-sm">
              {order.items.map((item, index) => (
                <li key={index} className="flex items-center justify-between">
                  <span>
                    {item.quantity} × {formatPrice(item.unitPrice)}
                  </span>
                  {order.status === "DELIVERED" && (
                    <Link href={`/products/${item.productId}`} className="text-[var(--color-primary)] underline">
                      Write a review
                    </Link>
                  )}
                </li>
              ))}
            </ul>

            <div className="mt-3 flex items-center justify-between border-t border-[var(--color-border)] pt-3">
              <span className="text-sm text-[var(--color-ink-muted)]">
                {new Date(order.createdAt).toLocaleDateString()}
              </span>
              <span className="font-price font-medium">{formatPrice(order.total)}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
