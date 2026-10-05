"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminErrorMessage } from "@/components/admin/adminPresentation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { hasStaffPermission, staffPermissions } from "@/lib/authorization";
import { sellerService } from "@/services/sellerService";

export function SellerModerationPanel() {
  const permissions = useAuthStore((state) => state.permissions);
  const queryClient = useQueryClient();
  const [error, setError] = useState<string>();
  const sellers = useQuery({
    queryKey: ["admin-sellers"],
    queryFn: () => sellerService.listAdmin(),
    enabled: hasStaffPermission(permissions, staffPermissions.sellersRead),
  });
  const action = useMutation({
    mutationFn: ({ id, operation }: { id: string; operation: "approve" | "suspend" }) =>
      operation === "approve" ? sellerService.approve(id) : sellerService.suspend(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["admin-sellers"] }),
    onError: (cause: Error) => setError(adminErrorMessage(cause)),
  });

  if (!hasStaffPermission(permissions, staffPermissions.sellersRead)) return null;

  return (
    <section className="surface-card mt-6 overflow-hidden rounded-xl">
      <div className="border-b border-line p-5">
        <h2 className="text-xl font-semibold tracking-tight">Seller moderation</h2>
        <p className="text-xs text-ink-500">Approve stores before their products can be published.</p>
      </div>
      {error && <PanelError message={error} />}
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
                <td className="px-5 py-4 font-semibold">{seller.storeName}</td>
                <td className="px-5 py-4">{seller.averageRating || "New"}</td>
                <td className="px-5 py-4">{seller.totalOrders}</td>
                <td className="px-5 py-4 text-xs font-semibold tracking-tight">{seller.status}</td>
                <td className="px-5 py-4 text-right">
                  {seller.status !== "APPROVED" && (
                    <button
                      type="button"
                      disabled={action.isPending}
                      onClick={() => action.mutate({ id: seller.id, operation: "approve" })}
                      className="mr-4 font-semibold text-success-500 disabled:opacity-50"
                    >
                      Approve
                    </button>
                  )}
                  {seller.status !== "SUSPENDED" && (
                    <button
                      type="button"
                      disabled={action.isPending}
                      onClick={() => action.mutate({ id: seller.id, operation: "suspend" })}
                      className="font-semibold text-danger-500 disabled:opacity-50"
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
  );
}

function PanelError({ message }: { message: string }) {
  return (
    <p role="alert" className="m-5 rounded-xl bg-red-50 p-3 text-sm font-semibold text-danger-500">
      {message}
    </p>
  );
}
