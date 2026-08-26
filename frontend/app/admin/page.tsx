"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgePercent, Boxes, LifeBuoy, ShieldCheck, Store, Truck } from "lucide-react";
import Link from "next/link";
import { hasStaffPermission, staffPermissions } from "@/lib/authorization";
import { orderService } from "@/services/orderService";
import { promotionService } from "@/services/promotionService";
import { sellerService } from "@/services/sellerService";
import { supportService } from "@/services/supportService";
import { useAuthStore } from "@/hooks/useAuthStore";
import { ApiError } from "@/types/api-error";
import type { PromotionPayload } from "@/types/promotion";

function money(value: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

export default function AdminPage() {
  const permissions = useAuthStore((state) => state.permissions);
  const canAccessAdmin = hasStaffPermission(permissions, staffPermissions.adminAccess);
  const queryClient = useQueryClient();
  const [tracking, setTracking] = useState<Record<string, string>>({});
  const [supportReplies, setSupportReplies] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [promotion, setPromotion] = useState<{
    code: string;
    name: string;
    type: "PERCENT" | "FIXED";
    value: string;
    minimumSubtotal: string;
    startsAt: string;
    endsAt: string;
  }>({ code: "", name: "", type: "PERCENT", value: "10", minimumSubtotal: "0", startsAt: "", endsAt: "" });
  const sellers = useQuery({
    queryKey: ["admin-sellers"],
    queryFn: () => sellerService.listAdmin(),
    enabled: hasStaffPermission(permissions, staffPermissions.sellersRead),
  });
  const orders = useQuery({
    queryKey: ["admin-orders"],
    queryFn: () => orderService.listAdmin(),
    enabled: hasStaffPermission(permissions, staffPermissions.ordersRead),
  });
  const promotions = useQuery({
    queryKey: ["admin-promotions"],
    queryFn: promotionService.list,
    enabled: hasStaffPermission(permissions, staffPermissions.promotionsRead),
  });
  const supportTickets = useQuery({
    queryKey: ["admin-support-tickets"],
    queryFn: () => supportService.listAdmin(),
    enabled: hasStaffPermission(permissions, staffPermissions.supportRead),
  });
  const refresh = (key: string) => void queryClient.invalidateQueries({ queryKey: [key] });
  const sellerAction = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "approve" | "suspend" }) =>
      action === "approve" ? sellerService.approve(id) : sellerService.suspend(id),
    onSuccess: () => refresh("admin-sellers"),
    onError: handleError,
  });
  const orderAction = useMutation({
    mutationFn: ({
      id,
      action,
    }: {
      id: string;
      action: "process" | "ship" | "deliver" | "acceptReturn" | "refund";
    }) => {
      if (action === "ship") return orderService.ship(id, tracking[id] ?? "");
      return orderService[action](id);
    },
    onSuccess: () => refresh("admin-orders"),
    onError: handleError,
  });
  const createPromotion = useMutation({
    mutationFn: (payload: PromotionPayload) => promotionService.create(payload),
    onSuccess: () => {
      refresh("admin-promotions");
      setPromotion({
        code: "",
        name: "",
        type: "PERCENT",
        value: "10",
        minimumSubtotal: "0",
        startsAt: "",
        endsAt: "",
      });
    },
    onError: handleError,
  });
  const togglePromotion = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: PromotionPayload }) =>
      promotionService.update(id, payload),
    onSuccess: () => refresh("admin-promotions"),
    onError: handleError,
  });
  const replyToSupport = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "IN_PROGRESS" | "RESOLVED" }) =>
      supportService.reply(id, supportReplies[id]?.trim() ?? "", status),
    onSuccess: (_, variables) => {
      setSupportReplies((current) => ({ ...current, [variables.id]: "" }));
      refresh("admin-support-tickets");
    },
    onError: handleError,
  });

  function handleError(cause: Error) {
    setError(cause instanceof ApiError ? cause.message : "The operation could not be completed.");
  }
  function submitPromotion(event: FormEvent) {
    event.preventDefault();
    createPromotion.mutate({
      code: promotion.code.trim().toUpperCase(),
      name: promotion.name.trim(),
      type: promotion.type,
      value: Number(promotion.value),
      minimumSubtotal: Number(promotion.minimumSubtotal),
      startsAt: new Date(promotion.startsAt).toISOString(),
      endsAt: new Date(promotion.endsAt).toISOString(),
      active: true,
    });
  }

  if (!canAccessAdmin)
    return (
      <main className="container-shell py-20 text-center">
        <ShieldCheck className="mx-auto text-brand-600" size={48} />
        <h1 className="mt-5 text-2xl font-black">Administrator access required</h1>
        <Link
          href="/login?next=/admin"
          className="mt-5 inline-flex rounded-md bg-brand-600 px-6 py-3 font-bold text-white"
        >
          Sign in
        </Link>
      </main>
    );

  const capturedValue =
    orders.data?.content
      .filter((order) => !["PENDING", "CANCELLED", "REFUNDED"].includes(order.status))
      .reduce((sum, order) => sum + order.total, 0) ?? 0;
  return (
    <main className="container-shell py-8">
      <div>
        <p className="text-xs font-bold tracking-widest text-brand-600 uppercase">Operations</p>
        <h1 className="mt-1 text-3xl font-black">Marketplace admin</h1>
      </div>
      <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface-card rounded-lg p-5">
          <Store className="text-brand-600" />
          <p className="mt-3 text-2xl font-black">{sellers.data?.totalElements ?? 0}</p>
          <p className="text-xs font-bold text-ink-500">Seller accounts</p>
        </div>
        <div className="surface-card rounded-lg p-5">
          <Boxes className="text-purple-600" />
          <p className="mt-3 text-2xl font-black">{orders.data?.totalElements ?? 0}</p>
          <p className="text-xs font-bold text-ink-500">Orders</p>
        </div>
        <div className="surface-card rounded-lg p-5">
          <BadgePercent className="text-success-500" />
          <p className="mt-3 text-2xl font-black">{money(capturedValue)}</p>
          <p className="text-xs font-bold text-ink-500">Captured order value</p>
        </div>
        <div className="surface-card rounded-lg p-5">
          <LifeBuoy className="text-accent-500" />
          <p className="mt-3 text-2xl font-black">
            {supportTickets.data?.content.filter((ticket) => ticket.status !== "RESOLVED").length ?? 0}
          </p>
          <p className="text-xs font-bold text-ink-500">Open support cases shown</p>
        </div>
      </section>
      {error && (
        <p role="alert" className="mt-5 rounded-md bg-red-50 p-3 text-sm font-semibold text-danger-500">
          {error}
        </p>
      )}

      <section className="surface-card mt-6 overflow-hidden rounded-xl">
        <div className="border-b border-line p-5">
          <h2 className="text-xl font-black">Seller moderation</h2>
          <p className="text-xs text-ink-500">Approve stores before their products can be published.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="bg-slate-50 text-xs text-ink-500 uppercase">
              <tr>
                <th className="px-5 py-3">Store</th>
                <th className="px-5 py-3">Rating</th>
                <th className="px-5 py-3">Orders</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {sellers.data?.content.map((seller) => (
                <tr key={seller.id}>
                  <td className="px-5 py-4 font-bold">{seller.storeName}</td>
                  <td className="px-5 py-4">{seller.averageRating || "New"}</td>
                  <td className="px-5 py-4">{seller.totalOrders}</td>
                  <td className="px-5 py-4 text-xs font-black">{seller.status}</td>
                  <td className="px-5 py-4 text-right">
                    {seller.status !== "APPROVED" && (
                      <button
                        type="button"
                        onClick={() => sellerAction.mutate({ id: seller.id, action: "approve" })}
                        className="mr-4 font-bold text-success-500"
                      >
                        Approve
                      </button>
                    )}
                    {seller.status !== "SUSPENDED" && (
                      <button
                        type="button"
                        onClick={() => sellerAction.mutate({ id: seller.id, action: "suspend" })}
                        className="font-bold text-danger-500"
                      >
                        Suspend
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="surface-card mt-6 overflow-hidden rounded-xl">
        <div className="border-b border-line p-5">
          <h2 className="text-xl font-black">Fulfillment and returns</h2>
          <p className="text-xs text-ink-500">
            Simulate the operational lifecycle after Stripe confirms payment.
          </p>
        </div>
        <div className="divide-y divide-line">
          {orders.data?.content.map((order) => (
            <div key={order.id} className="grid gap-3 p-5 text-sm lg:grid-cols-[120px_1fr_120px_2fr]">
              <div>
                <p className="font-mono font-bold">#{order.id.slice(0, 8)}</p>
                <p className="mt-1 text-xs text-ink-500">{new Date(order.createdAt).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="font-bold">{order.shippingName ?? "No address"}</p>
                <p className="mt-1 text-xs text-ink-500">
                  {order.items.length} lines · {money(order.total)}
                </p>
              </div>
              <span className="h-fit rounded-full bg-slate-100 px-3 py-1 text-center text-xs font-black">
                {order.status.replaceAll("_", " ")}
              </span>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {order.status === "CONFIRMED" && (
                  <button
                    type="button"
                    onClick={() => orderAction.mutate({ id: order.id, action: "process" })}
                    className="rounded border border-line px-3 py-2 font-bold"
                  >
                    Start processing
                  </button>
                )}
                {["CONFIRMED", "PROCESSING"].includes(order.status) && (
                  <>
                    <input
                      aria-label={`Tracking number for ${order.id}`}
                      value={tracking[order.id] ?? ""}
                      onChange={(event) =>
                        setTracking((current) => ({ ...current, [order.id]: event.target.value }))
                      }
                      placeholder="Tracking number"
                      className="h-9 w-40 rounded border border-line px-2"
                    />
                    <button
                      type="button"
                      disabled={!tracking[order.id]?.trim()}
                      onClick={() => orderAction.mutate({ id: order.id, action: "ship" })}
                      className="flex items-center gap-1 rounded bg-brand-600 px-3 py-2 font-bold text-white disabled:opacity-50"
                    >
                      <Truck size={15} /> Ship
                    </button>
                  </>
                )}
                {order.status === "SHIPPED" && (
                  <button
                    type="button"
                    onClick={() => orderAction.mutate({ id: order.id, action: "deliver" })}
                    className="rounded bg-success-500 px-3 py-2 font-bold text-white"
                  >
                    Mark delivered
                  </button>
                )}
                {order.status === "RETURN_REQUESTED" && (
                  <button
                    type="button"
                    onClick={() => orderAction.mutate({ id: order.id, action: "acceptReturn" })}
                    className="rounded border border-line px-3 py-2 font-bold"
                  >
                    Accept return
                  </button>
                )}
                {order.status === "RETURNED" && (
                  <button
                    type="button"
                    onClick={() => orderAction.mutate({ id: order.id, action: "refund" })}
                    className="rounded bg-ink-950 px-3 py-2 font-bold text-white"
                  >
                    Issue refund
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="surface-card mt-6 rounded-xl p-5">
        <div>
          <h2 className="text-xl font-black">Customer support</h2>
          <p className="text-xs text-ink-500">
            Review account-linked requests and publish a reply to the customer.
          </p>
        </div>
        <div className="mt-5 divide-y divide-line">
          {supportTickets.data?.content.map((ticket) => (
            <article
              key={ticket.id}
              className="grid gap-4 py-5 first:pt-0 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)]"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-black tracking-wider uppercase">
                  <span className="text-brand-700">{ticket.category}</span>
                  <span className="text-ink-500">#{ticket.id.slice(0, 8)}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-1 text-ink-700">
                    {ticket.status.replaceAll("_", " ")}
                  </span>
                </div>
                <h3 className="mt-2 font-black">{ticket.subject}</h3>
                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-ink-500">{ticket.message}</p>
                {ticket.orderId && (
                  <p className="mt-2 font-mono text-xs text-ink-500">Order #{ticket.orderId.slice(0, 8)}</p>
                )}
                {ticket.adminResponse && (
                  <p className="mt-3 rounded-lg bg-brand-50 p-3 text-sm leading-6">
                    <strong className="text-brand-700">Current reply:</strong> {ticket.adminResponse}
                  </p>
                )}
              </div>
              <div>
                <label className="text-xs font-bold">
                  Reply
                  <textarea
                    rows={4}
                    maxLength={5000}
                    value={supportReplies[ticket.id] ?? ""}
                    onChange={(event) =>
                      setSupportReplies((current) => ({ ...current, [ticket.id]: event.target.value }))
                    }
                    className="mt-1 w-full rounded-md border border-line px-3 py-2 text-sm font-normal"
                  />
                </label>
                <div className="mt-2 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={!supportReplies[ticket.id]?.trim() || replyToSupport.isPending}
                    onClick={() => replyToSupport.mutate({ id: ticket.id, status: "IN_PROGRESS" })}
                    className="rounded border border-line px-3 py-2 text-xs font-bold disabled:opacity-40"
                  >
                    Reply & keep open
                  </button>
                  <button
                    type="button"
                    disabled={!supportReplies[ticket.id]?.trim() || replyToSupport.isPending}
                    onClick={() => replyToSupport.mutate({ id: ticket.id, status: "RESOLVED" })}
                    className="rounded bg-brand-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
                  >
                    Reply & resolve
                  </button>
                </div>
              </div>
            </article>
          ))}
          {supportTickets.data?.content.length === 0 && (
            <p className="py-8 text-center text-sm text-ink-500">No customer support cases.</p>
          )}
        </div>
      </section>

      <section className="surface-card mt-6 rounded-xl p-5">
        <h2 className="text-xl font-black">Promotions</h2>
        <form onSubmit={submitPromotion} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-bold">
            Code
            <input
              required
              maxLength={40}
              value={promotion.code}
              onChange={(event) => setPromotion((current) => ({ ...current, code: event.target.value }))}
              className="mt-1 h-10 w-full rounded border border-line px-3 uppercase"
            />
          </label>
          <label className="text-xs font-bold">
            Campaign name
            <input
              required
              maxLength={160}
              value={promotion.name}
              onChange={(event) => setPromotion((current) => ({ ...current, name: event.target.value }))}
              className="mt-1 h-10 w-full rounded border border-line px-3"
            />
          </label>
          <label className="text-xs font-bold">
            Discount type
            <select
              value={promotion.type}
              onChange={(event) =>
                setPromotion((current) => ({ ...current, type: event.target.value as "PERCENT" | "FIXED" }))
              }
              className="mt-1 h-10 w-full rounded border border-line bg-white px-3"
            >
              <option value="PERCENT">Percent</option>
              <option value="FIXED">Fixed USD</option>
            </select>
          </label>
          <label className="text-xs font-bold">
            Value
            <input
              required
              type="number"
              min="0.01"
              step="0.01"
              value={promotion.value}
              onChange={(event) => setPromotion((current) => ({ ...current, value: event.target.value }))}
              className="mt-1 h-10 w-full rounded border border-line px-3"
            />
          </label>
          <label className="text-xs font-bold">
            Minimum subtotal
            <input
              required
              type="number"
              min="0"
              step="0.01"
              value={promotion.minimumSubtotal}
              onChange={(event) =>
                setPromotion((current) => ({ ...current, minimumSubtotal: event.target.value }))
              }
              className="mt-1 h-10 w-full rounded border border-line px-3"
            />
          </label>
          <label className="text-xs font-bold">
            Starts at
            <input
              required
              type="datetime-local"
              value={promotion.startsAt}
              onChange={(event) => setPromotion((current) => ({ ...current, startsAt: event.target.value }))}
              className="mt-1 h-10 w-full rounded border border-line px-3"
            />
          </label>
          <label className="text-xs font-bold">
            Ends at
            <input
              required
              type="datetime-local"
              value={promotion.endsAt}
              onChange={(event) => setPromotion((current) => ({ ...current, endsAt: event.target.value }))}
              className="mt-1 h-10 w-full rounded border border-line px-3"
            />
          </label>
          <button
            type="submit"
            disabled={createPromotion.isPending}
            className="self-end rounded bg-brand-600 px-4 py-2.5 text-sm font-bold text-white"
          >
            Create promotion
          </button>
        </form>
        <div className="mt-5 divide-y divide-line">
          {promotions.data?.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div>
                <span className="font-mono font-black text-brand-700">{item.code}</span>
                <span className="ml-3 font-bold">{item.name}</span>
                <span className="ml-2 text-xs text-ink-500">
                  {item.type === "PERCENT" ? `${item.value}%` : money(item.value)} · min{" "}
                  {money(item.minimumSubtotal)}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  togglePromotion.mutate({ id: item.id, payload: { ...item, active: !item.active } })
                }
                className={`rounded-full px-3 py-1 text-xs font-black ${item.active ? "bg-emerald-50 text-success-500" : "bg-slate-100 text-ink-500"}`}
              >
                {item.active ? "Active" : "Inactive"}
              </button>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
