"use client";

import Link from "next/link";
import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { orderService } from "@/services/orderService";

export default function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ orderId?: string }>;
}) {
  const { orderId } = use(searchParams);

  const { data: order } = useQuery({
    queryKey: ["order", orderId],
    queryFn: () => orderService.getById(orderId as string),
    enabled: Boolean(orderId),
    refetchInterval: (query) => (query.state.data?.status === "PENDING" ? 2000 : false),
  });

  return (
    <div className="mx-auto max-w-md text-center">
      <h1 className="font-display mb-3 text-3xl font-semibold text-[var(--color-primary)]">Thank you</h1>
      <p className="text-[var(--color-ink-muted)]">
        Your payment was received. We&apos;ll confirm your order as soon as it&apos;s processed.
      </p>

      {order && (
        <p className="mt-4 text-sm">
          Order status: <span className="font-medium">{order.status}</span>
        </p>
      )}

      <Link href="/orders" className="mt-6 inline-block text-[var(--color-primary)] underline">
        View your orders
      </Link>
    </div>
  );
}
