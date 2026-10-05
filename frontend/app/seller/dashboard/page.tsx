"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Box, DollarSign, PackageCheck, Plus, Star, Store } from "lucide-react";
import Link from "next/link";
import { orderService } from "@/services/orderService";
import { productService } from "@/services/productService";
import { sellerService } from "@/services/sellerService";
import { useAuthStore } from "@/hooks/useAuthStore";
import { ApiError } from "@/types/api-error";

function money(value: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

function SellerRegistration({ onRegistered }: { onRegistered: () => void }) {
  const [storeName, setStoreName] = useState("");
  const [error, setError] = useState<string>();
  const register = useMutation({
    mutationFn: () => sellerService.register(storeName.trim()),
    onSuccess: onRegistered,
    onError: (cause) =>
      setError(cause instanceof ApiError ? cause.message : "Your store could not be created."),
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    register.mutate();
  }
  return (
    <main className="container-shell py-16">
      <div className="surface-card mx-auto max-w-lg rounded-xl p-7 sm:p-10">
        <Store className="text-brand-600" size={42} />
        <h1 className="mt-5 text-3xl font-semibold tracking-tight">Open your store</h1>
        <p className="mt-3 text-sm leading-6 text-ink-500">
          Create a seller profile, draft SKU-based listings, and submit them after marketplace approval.
        </p>
        <form onSubmit={submit} className="mt-6">
          <label className="text-sm font-semibold">
            Store name
            <input
              required
              minLength={3}
              maxLength={120}
              value={storeName}
              onChange={(event) => setStoreName(event.target.value)}
              className="mt-2 h-12 w-full rounded-xl border border-line px-4 font-normal"
            />
          </label>
          {error && <p className="mt-3 text-sm font-semibold text-danger-500">{error}</p>}
          <button
            disabled={register.isPending}
            className="mt-5 h-12 w-full rounded-full bg-primary font-semibold tracking-tight text-on-primary"
          >
            {register.isPending ? "Creating" : "Create seller profile"}
          </button>
        </form>
      </div>
    </main>
  );
}

export default function SellerDashboardPage() {
  const role = useAuthStore((state) => state.role);
  const queryClient = useQueryClient();
  const [error, setError] = useState<string>();
  const seller = useQuery({
    queryKey: ["seller-me"],
    queryFn: sellerService.me,
    retry: false,
    enabled: role === "SELLER",
  });
  const products = useQuery({
    queryKey: ["seller-products"],
    queryFn: () => productService.mine(),
    enabled: Boolean(seller.data),
  });
  const orders = useQuery({
    queryKey: ["seller-orders"],
    queryFn: () => orderService.listSeller(),
    enabled: Boolean(seller.data),
  });
  const publish = useMutation({
    mutationFn: productService.publish,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["seller-products"] }),
    onError: (cause) =>
      setError(cause instanceof ApiError ? cause.message : "The listing could not be published."),
  });
  const archive = useMutation({
    mutationFn: productService.archive,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["seller-products"] }),
    onError: (cause) =>
      setError(cause instanceof ApiError ? cause.message : "The listing could not be archived."),
  });

  if (role !== "SELLER")
    return (
      <main className="container-shell py-20 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">A seller account is required</h1>
        <Link
          href="/register"
          className="mt-5 inline-flex rounded-full bg-primary px-6 py-3 font-semibold text-on-primary"
        >
          Create seller account
        </Link>
      </main>
    );
  if (seller.isLoading)
    return (
      <main className="container-shell py-10">
        <div className="h-96 animate-pulse rounded-xl bg-slate-200" />
      </main>
    );
  if (!seller.data)
    return (
      <SellerRegistration
        onRegistered={() => void queryClient.invalidateQueries({ queryKey: ["seller-me"] })}
      />
    );

  const revenue =
    orders.data?.content
      .filter((order) => !["PENDING", "CANCELLED", "REFUNDED"].includes(order.status))
      .reduce((sum, order) => sum + order.total, 0) ?? 0;
  const lowStock = products.data?.content.filter((product) => product.stockQuantity < 10).length ?? 0;

  return (
    <main className="container-shell py-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Seller Center</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">{seller.data.storeName}</h1>
          <p className="mt-1 text-sm text-ink-500">
            Store status:{" "}
            <span
              className={`font-semibold tracking-tight ${seller.data.status === "APPROVED" ? "text-success-500" : "text-amber-700"}`}
            >
              {seller.data.status}
            </span>
          </p>
        </div>
        <Link
          href="/seller/products/new"
          className="flex h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold tracking-tight text-on-primary"
        >
          <Plus aria-hidden="true" size={18} /> New listing
        </Link>
      </header>
      {seller.data.status !== "APPROVED" && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>Approval pending.</strong> You can prepare draft listings now. Publishing unlocks after an
          admin approves your store.
        </div>
      )}
      <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Store performance">
        <div className="surface-card rounded-xl p-5">
          <DollarSign className="text-success-500" size={22} />
          <p className="mt-3 text-2xl font-semibold tracking-tight">{money(revenue)}</p>
          <p className="text-xs font-semibold text-ink-500">Order value</p>
        </div>
        <div className="surface-card rounded-xl p-5">
          <PackageCheck className="text-brand-600" size={22} />
          <p className="mt-3 text-2xl font-semibold tracking-tight">{orders.data?.totalElements ?? 0}</p>
          <p className="text-xs font-semibold text-ink-500">Orders containing your SKUs</p>
        </div>
        <div className="surface-card rounded-xl p-5">
          <Box className="text-purple-600" size={22} />
          <p className="mt-3 text-2xl font-semibold tracking-tight">{products.data?.totalElements ?? 0}</p>
          <p className="text-xs font-semibold text-ink-500">Listings, {lowStock} low stock</p>
        </div>
        <div className="surface-card rounded-xl p-5">
          <Star className="text-amber-500" size={22} />
          <p className="mt-3 text-2xl font-semibold tracking-tight">
            {seller.data.averageRating > 0 ? seller.data.averageRating.toFixed(1) : "New"}
          </p>
          <p className="text-xs font-semibold text-ink-500">Store rating</p>
        </div>
      </section>
      {error && (
        <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm font-semibold text-danger-500">
          {error}
        </p>
      )}
      <section className="surface-card mt-6 overflow-hidden rounded-xl">
        <div className="flex items-center justify-between border-b border-line p-5">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Listings</h2>
            <p className="text-xs text-ink-500">Manage catalog visibility and SKU inventory.</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-xs text-ink-500 uppercase">
              <tr>
                <th className="px-5 py-3">Product</th>
                <th className="px-5 py-3">Price</th>
                <th className="px-5 py-3">SKUs</th>
                <th className="px-5 py-3">Stock</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {products.data?.content.map((product) => (
                <tr key={product.id}>
                  <td className="px-5 py-4 font-semibold">
                    {product.title}
                    <span className="block text-xs font-normal text-ink-500">{product.brand}</span>
                  </td>
                  <td className="px-5 py-4 font-semibold">{money(product.price)}</td>
                  <td className="px-5 py-4">{product.variants.length}</td>
                  <td
                    className={`px-5 py-4 font-semibold ${product.stockQuantity < 10 ? "text-danger-500" : ""}`}
                  >
                    {product.stockQuantity}
                  </td>
                  <td className="px-5 py-4">
                    <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold">
                      {product.status}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link
                      href={`/seller/products/${product.id}/edit`}
                      className="mr-4 font-semibold text-brand-600"
                    >
                      Edit
                    </Link>
                    {product.status === "DRAFT" && (
                      <button
                        type="button"
                        onClick={() => publish.mutate(product.id)}
                        className="font-semibold text-success-500"
                      >
                        Publish
                      </button>
                    )}
                    {product.status === "PUBLISHED" && (
                      <button
                        type="button"
                        onClick={() => archive.mutate(product.id)}
                        className="font-semibold text-danger-500"
                      >
                        Archive
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {products.data?.content.length === 0 && (
          <p className="p-8 text-center text-sm text-ink-500">
            No listings yet. Create your first SKU-based product.
          </p>
        )}
      </section>
      <section className="surface-card mt-6 rounded-xl p-5">
        <h2 className="text-xl font-semibold tracking-tight">Recent orders</h2>
        <p className="mt-1 text-xs text-ink-500">
          Only your store’s line items and customer delivery details are shown.
        </p>
        <div className="mt-4 divide-y divide-line">
          {orders.data?.content.slice(0, 8).map((order) => (
            <div key={order.id} className="grid gap-2 py-4 text-sm sm:grid-cols-[120px_1fr_110px_100px]">
              <span className="font-mono font-semibold">#{order.id.slice(0, 8)}</span>
              <span>{order.items.map((item) => `${item.quantity}x ${item.title}`).join(", ")}</span>
              <span className="font-semibold">{money(order.total)}</span>
              <span className="text-right text-xs font-semibold tracking-tight text-brand-600">
                {order.fulfillmentOnHold ? "PAYMENT REVIEW" : order.status.replaceAll("_", " ")}
              </span>
            </div>
          ))}
        </div>
        {orders.data?.content.length === 0 && (
          <p className="mt-4 text-sm text-ink-500">No customer orders yet.</p>
        )}
      </section>
    </main>
  );
}
