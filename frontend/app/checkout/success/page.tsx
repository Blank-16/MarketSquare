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
      <h1 className="mt-5 text-3xl font-black">Thank you for your order</h1>
      <p className="mx-auto mt-3 max-w-md text-ink-500">
        Your payment was received. We&apos;ll confirm your order as soon as it&apos;s processed.
      </p>

      {order && (
        <p className="mt-4 text-sm">
          Order status: <span className="font-bold text-brand-600">{order.status}</span>
        </p>
      )}

      <Link
        href="/orders"
        className="mt-6 inline-flex rounded-md bg-brand-600 px-6 py-3 font-bold text-white"
      >
        View your orders
      </Link>
    </main>
  );
}
