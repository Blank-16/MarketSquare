"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Box, ExternalLink, MapPin, PackageCheck, RotateCcw, Truck } from "lucide-react";
import Link from "next/link";
import { orderService } from "@/services/orderService";
import { useAuthStore } from "@/hooks/useAuthStore";
import { ApiError } from "@/types/api-error";
import type { OrderStatus } from "@/types/order";

function money(value: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value);
}

const statusStyle: Record<OrderStatus, string> = {
  PENDING: "bg-amber-50 text-amber-800",
  CONFIRMED: "bg-blue-50 text-brand-700",
  PROCESSING: "bg-purple-50 text-purple-700",
  SHIPPED: "bg-cyan-50 text-cyan-700",
  DELIVERED: "bg-emerald-50 text-success-500",
  CANCELLED: "bg-red-50 text-danger-500",
  RETURN_REQUESTED: "bg-orange-50 text-orange-700",
  RETURNED: "bg-slate-100 text-ink-700",
  REFUNDED: "bg-slate-100 text-ink-700",
};

const activeSteps: OrderStatus[] = ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"];

export default function OrdersPage() {
  const email = useAuthStore((state) => state.email);
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState("");
  const orders = useQuery({
    queryKey: ["orders", filter],
    queryFn: () => orderService.list(filter || undefined),
    enabled: Boolean(email),
  });
  const action = useMutation({
    mutationFn: ({ id, kind }: { id: string; kind: "cancel" | "return" }) =>
      kind === "cancel" ? orderService.cancel(id) : orderService.requestReturn(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["orders"] }),
  });

  if (!email)
    return (
      <main className="container-shell py-20 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Sign in to view orders</h1>
        <Link
          href="/login?next=/orders"
          className="mt-5 inline-flex rounded-full bg-primary px-6 py-3 font-semibold text-on-primary"
        >
          Sign in
        </Link>
      </main>
    );
  if (orders.isLoading)
    return (
      <main className="container-shell py-10">
        <div className="h-[500px] animate-pulse rounded-xl bg-slate-200" />
      </main>
    );

  return (
    <main className="container-shell py-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Your account</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Orders & returns</h1>
        </div>
        <label className="text-sm font-semibold">
          Filter by status
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            className="ml-2 h-10 rounded-xl border border-line bg-surface px-3 font-normal"
          >
            <option value="">All orders</option>
            {Object.keys(statusStyle).map((status) => (
              <option key={status}>{status.replaceAll("_", " ")}</option>
            ))}
          </select>
        </label>
      </div>
      {orders.isError && (
        <div className="surface-card rounded-xl p-10 text-center">
          <h2 className="text-xl font-semibold tracking-tight">Orders could not be loaded</h2>
          <button
            type="button"
            onClick={() => void orders.refetch()}
            className="mt-4 rounded-full bg-primary px-5 py-2 font-semibold text-on-primary"
          >
            Try again
          </button>
        </div>
      )}
      {orders.data?.content.length === 0 && (
        <div className="surface-card rounded-xl p-12 text-center">
          <Box className="mx-auto text-brand-600" size={46} />
          <h2 className="mt-4 text-xl font-semibold tracking-tight">No orders found</h2>
          <p className="mt-2 text-sm text-ink-500">
            Completed purchases and return updates will appear here.
          </p>
          <Link href="/" className="mt-5 inline-block font-semibold text-brand-600">
            Start shopping
          </Link>
        </div>
      )}
      <div className="space-y-5">
        {orders.data?.content.map((order) => {
          const progress = activeSteps.indexOf(order.status);
          return (
            <article key={order.id} className="surface-card overflow-hidden rounded-xl">
              <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-slate-50 px-5 py-4">
                <div>
                  <p className="text-xs font-semibold text-ink-500 uppercase">
                    Order placed {new Date(order.createdAt).toLocaleDateString()}
                  </p>
                  <p className="mt-1 font-mono text-sm font-semibold">
                    #{order.id.slice(0, 8).toUpperCase()}
                  </p>
                </div>
                <div className="text-right">
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold tracking-tight ${statusStyle[order.status]}`}
                  >
                    {order.status.replaceAll("_", " ")}
                  </span>
                  <p className="mt-1 text-sm font-semibold tracking-tight">
                    {money(order.total, order.currency)}
                  </p>
                </div>
              </header>
              <div className="p-5 sm:p-6">
                {progress >= 0 && (
                  <ol className="mb-6 grid grid-cols-4" aria-label="Fulfillment progress">
                    {activeSteps.map((step, index) => (
                      <li key={step} className="relative text-center">
                        <span
                          className={`relative z-10 mx-auto grid h-8 w-8 place-items-center rounded-full text-xs font-semibold tracking-tight ${index <= progress ? "bg-primary text-on-primary" : "bg-slate-200 text-ink-500"}`}
                        >
                          {index + 1}
                        </span>
                        {index < 3 && (
                          <span
                            className={`absolute top-4 left-1/2 h-1 w-full ${index < progress ? "bg-primary" : "bg-slate-200"}`}
                          />
                        )}
                        <span className="mt-2 block text-[10px] font-semibold uppercase sm:text-xs">
                          {step}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
                {order.fulfillmentOnHold && (
                  <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
                    <strong>Payment confirmed.</strong> We’re completing a routine order verification before
                    fulfillment. No action is required from you.
                  </p>
                )}
                <ul className="divide-y divide-line">
                  {order.items.map((item) => (
                    <li
                      key={item.variantId ?? item.productId}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0"
                    >
                      <div>
                        <Link
                          href={`/products/${item.productId}`}
                          className="font-semibold hover:text-brand-600"
                        >
                          {item.title || "Marketplace product"}
                        </Link>
                        <p className="mt-1 text-xs text-ink-500">
                          {item.quantity} x {money(item.unitPrice, order.currency)}
                          {item.sku ? `, SKU ${item.sku}` : ""}
                        </p>
                      </div>
                      {order.status === "DELIVERED" && (
                        <Link
                          href={`/products/${item.productId}#reviews`}
                          className="text-xs font-semibold text-brand-600"
                        >
                          Write a review <ExternalLink className="inline" size={12} />
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
                <div className="mt-5 grid gap-3 border-t border-line pt-5 text-sm sm:grid-cols-2">
                  <p className="flex items-start gap-2">
                    <MapPin aria-hidden="true" className="mt-0.5 shrink-0 text-brand-600" size={17} />
                    <span>
                      <strong>{order.shippingName ?? "Delivery address"}</strong>
                      <br />
                      <span className="text-ink-500">
                        {order.shippingAddress ?? "Address captured during checkout"}
                      </span>
                    </span>
                  </p>
                  <p className="flex items-start gap-2">
                    <Truck aria-hidden="true" className="mt-0.5 shrink-0 text-brand-600" size={17} />
                    <span>
                      <strong>{order.shippingMethod ?? "Standard"} shipping</strong>
                      <br />
                      <span className="text-ink-500">
                        {order.trackingNumber
                          ? `Tracking: ${order.trackingNumber}`
                          : order.status === "SHIPPED"
                            ? "Tracking is being updated"
                            : "Tracking appears after dispatch"}
                      </span>
                    </span>
                  </p>
                </div>
                <dl className="mt-5 flex flex-wrap justify-end gap-x-6 gap-y-2 border-t border-line pt-4 text-xs text-ink-500">
                  <div>
                    <dt className="inline">Subtotal: </dt>
                    <dd className="inline font-semibold text-ink-950">
                      {money(order.subtotal, order.currency)}
                    </dd>
                  </div>
                  {order.discount > 0 && (
                    <div>
                      <dt className="inline">Discount: </dt>
                      <dd className="inline font-semibold text-success-500">
                        −{money(order.discount, order.currency)}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="inline">Shipping: </dt>
                    <dd className="inline font-semibold text-ink-950">
                      {order.shippingFee ? money(order.shippingFee, order.currency) : "Free"}
                    </dd>
                  </div>
                </dl>
                <div className="mt-5 flex flex-wrap justify-end gap-3">
                  {order.cancellable && (
                    <button
                      type="button"
                      onClick={() => action.mutate({ id: order.id, kind: "cancel" })}
                      disabled={action.isPending}
                      className="rounded-xl border border-danger-500 px-4 py-2 text-sm font-semibold text-danger-500"
                    >
                      Cancel order
                    </button>
                  )}
                  {order.returnable && (
                    <button
                      type="button"
                      onClick={() => action.mutate({ id: order.id, kind: "return" })}
                      disabled={action.isPending}
                      className="flex items-center gap-2 rounded-xl border border-line px-4 py-2 text-sm font-semibold"
                    >
                      <RotateCcw aria-hidden="true" size={16} /> Request return
                    </button>
                  )}
                  {order.status === "DELIVERED" && (
                    <span className="flex items-center gap-1 text-xs font-semibold text-success-500">
                      <PackageCheck aria-hidden="true" size={16} />
                      {order.returnEligibleUntil
                        ? `Return by ${new Date(order.returnEligibleUntil).toLocaleDateString()}`
                        : "Delivered"}
                    </span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {action.isError && (
        <p
          role="alert"
          className="fixed right-5 bottom-5 rounded-xl bg-danger-500 px-5 py-3 text-sm font-semibold text-on-status shadow-float"
        >
          {action.error instanceof ApiError ? action.error.message : "Order could not be updated."}
        </p>
      )}
    </main>
  );
}
