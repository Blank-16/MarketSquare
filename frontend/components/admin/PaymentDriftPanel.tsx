"use client";

import { useQuery } from "@tanstack/react-query";
import { adminErrorMessage } from "@/components/admin/adminPresentation";
import { Button } from "@/components/ui/Button";
import { useAuthStore } from "@/hooks/useAuthStore";
import { hasStaffPermission, staffPermissions } from "@/lib/authorization";
import { reconciliationService } from "@/services/reconciliationService";

const REFRESH_MS = 60_000;

const guidance: Record<string, { title: string; action: string }> = {
  ORDER_RELEASED_WITHOUT_CAPTURE: {
    title: "Released without a captured payment",
    action: "Hold fulfillment until Stripe confirms the payment.",
  },
  CAPTURED_ORDER_NOT_PROGRESSED: {
    title: "Paid but not moved forward",
    action: "Check the outbox backlog, then replay the payment outcome.",
  },
  SESSION_NOT_RESOLVED: {
    title: "Checkout session never resolved",
    action: "Check the session in Stripe and apply the matching outcome.",
  },
  REFUND_STATE_MISMATCH: {
    title: "Refund recorded on one side only",
    action: "Compare with Stripe refunds, then align the local record.",
  },
  DISPUTE_OPEN: {
    title: "Open card dispute",
    action:
      "Submit evidence in Stripe before the deadline, and hold fulfillment if the order has not shipped.",
  },
};

function label(status: string | null): string {
  return status ? status.replaceAll("_", " ").toLowerCase() : "none";
}

export function PaymentDriftPanel() {
  const permissions = useAuthStore((state) => state.permissions);
  const allowed = hasStaffPermission(permissions, staffPermissions.ordersRead);
  const report = useQuery({
    queryKey: ["admin-payment-drift"],
    queryFn: reconciliationService.drift,
    enabled: allowed,
    staleTime: REFRESH_MS,
    refetchOnWindowFocus: false,
    retry: false,
  });

  if (!allowed) return null;

  return (
    <section className="surface-card mt-6 overflow-hidden rounded-xl" aria-labelledby="payment-drift-heading">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line p-5">
        <div>
          <h2 id="payment-drift-heading" className="text-xl font-semibold tracking-tight">
            Payments that need attention
          </h2>
          <p className="text-sm text-ink-500">
            Orders and payments whose states disagree, from the last 120 days, plus every open dispute.
            Refreshes every minute.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => void report.refetch()} disabled={report.isFetching}>
          {report.isFetching ? "Checking" : "Check again"}
        </Button>
      </div>

      {report.isError && (
        <p role="alert" className="m-5 rounded-xl bg-red-50 p-3 text-sm font-semibold text-danger-500">
          {adminErrorMessage(report.error)}
        </p>
      )}

      {report.data && report.data.total === 0 && (
        <p className="p-5 text-sm text-ink-700">
          No mismatches. Every order and payment from the last 120 days agree.
        </p>
      )}

      {report.data && report.data.total > 0 && (
        <>
          <ul className="grid gap-3 border-b border-line p-5 sm:grid-cols-2" aria-label="Mismatch types">
            {Object.entries(report.data.countsByType).map(([type, count]) => (
              <li key={type} className="rounded-md border border-line p-3">
                <p className="text-sm font-semibold">
                  {guidance[type]?.title ?? type} <span className="tabular-nums text-ink-500">({count})</span>
                </p>
                {guidance[type] && <p className="mt-1 text-sm text-ink-500">{guidance[type].action}</p>}
              </li>
            ))}
          </ul>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <caption className="sr-only">Orders and payments that disagree, oldest first</caption>
              <thead className="text-ink-500">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Order
                  </th>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Problem
                  </th>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Order status
                  </th>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Payment status
                  </th>
                  <th scope="col" className="px-5 py-3 font-medium">
                    Since
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {report.data.items.map((item) => (
                  <tr key={`${item.orderId}-${item.driftType}`}>
                    <td className="px-5 py-3 font-mono" title={item.orderId}>
                      #{item.orderId.slice(0, 8)}
                    </td>
                    <td className="px-5 py-3">{guidance[item.driftType]?.title ?? item.driftType}</td>
                    <td className="px-5 py-3">{label(item.orderStatus)}</td>
                    <td className="px-5 py-3">{label(item.paymentStatus)}</td>
                    <td className="px-5 py-3 tabular-nums">{new Date(item.since).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {report.data.total > report.data.items.length && (
            <p className="border-t border-line p-4 text-sm text-ink-500">
              Showing the oldest {report.data.items.length} of {report.data.total}.
            </p>
          )}
        </>
      )}
    </section>
  );
}
