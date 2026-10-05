"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Truck } from "lucide-react";
import { adminErrorMessage, formatMoney } from "@/components/admin/adminPresentation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { hasStaffPermission, staffPermissions } from "@/lib/authorization";
import { orderService } from "@/services/orderService";

type OrderOperation = "process" | "ship" | "deliver" | "acceptReturn" | "refund";

export function OrderOperationsPanel() {
  const permissions = useAuthStore((state) => state.permissions);
  const queryClient = useQueryClient();
  const [tracking, setTracking] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const orders = useQuery({
    queryKey: ["admin-orders"],
    queryFn: () => orderService.listAdmin(),
    enabled: hasStaffPermission(permissions, staffPermissions.ordersRead),
  });
  const action = useMutation({
    mutationFn: ({ id, operation }: { id: string; operation: OrderOperation }) => {
      if (operation === "ship") return orderService.ship(id, tracking[id] ?? "");
      return orderService[operation](id);
    },
    onMutate: () => setError(undefined),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin-orders"] }),
    onError: (cause: Error) => setError(adminErrorMessage(cause)),
  });

  if (!hasStaffPermission(permissions, staffPermissions.ordersRead)) return null;

  return (
    <section className="surface-card mt-6 overflow-hidden rounded-xl">
      <div className="border-b border-line p-5">
        <h2 className="text-xl font-semibold tracking-tight">Fulfillment and returns</h2>
        <p className="text-xs text-ink-500">Move paid orders through fulfillment, returns, and refunds.</p>
      </div>
      {error && (
        <p role="alert" className="m-5 rounded-xl bg-red-50 p-3 text-sm font-semibold text-danger-500">
          {error}
        </p>
      )}
      <div className="divide-y divide-line">
        {orders.data?.content.map((order) => (
          <div key={order.id} className="grid gap-3 p-5 text-sm lg:grid-cols-[120px_1fr_120px_2fr]">
            <div>
              <p className="font-mono font-semibold">#{order.id.slice(0, 8)}</p>
              <p className="mt-1 text-xs text-ink-500">{new Date(order.createdAt).toLocaleDateString()}</p>
            </div>
            <div>
              <p className="font-semibold">{order.shippingName ?? "No address"}</p>
              <p className="mt-1 text-xs text-ink-500">
                {order.items.length} lines, {formatMoney(order.total)}
              </p>
            </div>
            <span className="h-fit rounded-full bg-slate-100 px-3 py-1 text-center text-xs font-semibold tracking-tight">
              {order.status.replaceAll("_", " ")}
            </span>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {order.fulfillmentOnHold && (
                <span className="rounded-full bg-amber-50 px-3 py-2 text-xs font-semibold tracking-tight text-amber-800">
                  Awaiting risk decision
                </span>
              )}
              {!order.fulfillmentOnHold && order.status === "CONFIRMED" && (
                <ActionButton
                  label="Start processing"
                  disabled={action.isPending}
                  onClick={() => action.mutate({ id: order.id, operation: "process" })}
                />
              )}
              {!order.fulfillmentOnHold && ["CONFIRMED", "PROCESSING"].includes(order.status) && (
                <>
                  <input
                    aria-label={`Tracking number for ${order.id}`}
                    value={tracking[order.id] ?? ""}
                    onChange={(event) =>
                      setTracking((current) => ({ ...current, [order.id]: event.target.value }))
                    }
                    placeholder="Tracking number"
                    className="h-9 w-40 rounded-xl border border-line px-2"
                  />
                  <button
                    type="button"
                    disabled={!tracking[order.id]?.trim() || action.isPending}
                    onClick={() => action.mutate({ id: order.id, operation: "ship" })}
                    className="flex items-center gap-1 rounded-full bg-primary px-3 py-2 font-semibold text-on-primary disabled:opacity-50"
                  >
                    <Truck aria-hidden="true" size={15} /> Ship
                  </button>
                </>
              )}
              {!order.fulfillmentOnHold && order.status === "SHIPPED" && (
                <ActionButton
                  label="Mark delivered"
                  disabled={action.isPending}
                  emphasized
                  onClick={() => action.mutate({ id: order.id, operation: "deliver" })}
                />
              )}
              {!order.fulfillmentOnHold && order.status === "RETURN_REQUESTED" && (
                <ActionButton
                  label="Accept return"
                  disabled={action.isPending}
                  onClick={() => action.mutate({ id: order.id, operation: "acceptReturn" })}
                />
              )}
              {!order.fulfillmentOnHold && order.status === "RETURNED" && (
                <ActionButton
                  label="Issue refund"
                  disabled={action.isPending}
                  dark
                  onClick={() => action.mutate({ id: order.id, operation: "refund" })}
                />
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ActionButton({
  label,
  disabled,
  onClick,
  emphasized = false,
  dark = false,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  emphasized?: boolean;
  dark?: boolean;
}) {
  const color = dark
    ? "bg-board text-white"
    : emphasized
      ? "bg-success-500 text-on-status"
      : "border border-line";
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`rounded-xl px-3 py-2 font-semibold disabled:opacity-50 ${color}`}
    >
      {label}
    </button>
  );
}
