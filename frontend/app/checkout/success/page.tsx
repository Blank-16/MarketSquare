"use client";

import Link from "next/link";
import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { orderService } from "@/services/orderService";
import { PackageCheck } from "lucide-react";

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
    <main className="container-shell py-20 text-center">
      <PackageCheck className="mx-auto text-success-500" size={58} />
      <h1 className="mt-5 text-3xl font-semibold tracking-tight">Thank you for your order</h1>
      <p className="mx-auto mt-3 max-w-md text-ink-500">
        Your payment was received. We’ll confirm your order as soon as it’s processed.
      </p>

      {order && (
        <div className="mt-4 text-sm">
          <p>
            Order status: <span className="font-semibold text-brand-600">{order.status}</span>
          </p>
          {order.fulfillmentOnHold && (
            <p className="mx-auto mt-3 max-w-md rounded-xl bg-amber-50 p-3 text-amber-950">
              Payment is confirmed while we complete a routine order verification.
            </p>
          )}
        </div>
      )}

      <Link
        href="/orders"
        className="mt-6 inline-flex rounded-full bg-primary px-6 py-3 font-semibold text-on-primary"
      >
        View your orders
      </Link>
    </main>
  );
}
