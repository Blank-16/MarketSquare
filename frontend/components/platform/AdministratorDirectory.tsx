"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck, UserRoundCheck, UserRoundX } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatPlatformDate } from "@/lib/administration";
import { administrationService } from "@/services/administrationService";
import type { Administrator } from "@/types/administration";
import { ApiError } from "@/types/api-error";
import { PaginationControls } from "@/components/platform/PaginationControls";

type LifecycleAction = "disable" | "reactivate";

interface PendingAction {
  administrator: Administrator;
  action: LifecycleAction;
}

export function AdministratorDirectory() {
  const queryClient = useQueryClient();
  const actorUserId = useAuthStore((state) => state.userId);
  const [page, setPage] = useState(0);
  const [pendingAction, setPendingAction] = useState<PendingAction>();
  const [reason, setReason] = useState("");
  const administrators = useQuery({
    queryKey: ["platform", "administrators", page],
    queryFn: () => administrationService.listAdministrators(page),
  });
  const lifecycleMutation = useMutation({
    mutationFn: ({ administrator, action, reason }: PendingAction & { reason: string }) =>
      action === "disable"
        ? administrationService.disableAdministrator(administrator.id, reason)
        : administrationService.reactivateAdministrator(administrator.id, reason),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["platform", "administrators"] }),
        queryClient.invalidateQueries({ queryKey: ["platform", "audit-events"] }),
      ]);
      setPendingAction(undefined);
      setReason("");
    },
  });

  function beginAction(administrator: Administrator, action: LifecycleAction) {
    lifecycleMutation.reset();
    setReason("");
    setPendingAction({ administrator, action });
  }

  function submitAction(event: FormEvent) {
    event.preventDefault();
    if (!pendingAction || !reason.trim()) return;
    lifecycleMutation.mutate({ ...pendingAction, reason: reason.trim() });
  }

  return (
    <section className="surface-card overflow-hidden rounded-3xl" aria-labelledby="administrator-heading">
      <div className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-tight tracking-[0.14em] text-brand-600 uppercase">
            Identity governance
          </p>
          <h2 id="administrator-heading" className="mt-1 text-xl font-semibold tracking-tight">
            Administrator accounts
          </h2>
          <p className="mt-1 text-xs text-ink-500">
            Disable access immediately or restore a reviewed staff account.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-full bg-brand-50 px-4 py-2 text-xs font-semibold tracking-tight text-brand-700">
          <ShieldCheck aria-hidden="true" size={16} />
          {administrators.data?.totalElements ?? 0} privileged accounts
        </div>
      </div>

      {administrators.isPending && (
        <p role="status" className="p-6 text-sm text-ink-500">
          Loading administrator accounts
        </p>
      )}
      {administrators.isError && (
        <p role="alert" className="m-5 rounded-xl bg-red-50 p-4 text-sm font-semibold text-danger-500">
          {errorMessage(administrators.error, "Administrator accounts could not be loaded.")}
        </p>
      )}
      {administrators.data?.content.length === 0 && (
        <p className="p-6 text-sm text-ink-500">No administrator accounts were found.</p>
      )}
      {administrators.data && administrators.data.content.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-[11px] tracking-wider text-ink-500 uppercase">
              <tr>
                <th className="px-5 py-3">Account</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Last changed</th>
                <th className="px-5 py-3 text-right">Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {administrators.data.content.map((administrator) => {
                const isCurrentActor = administrator.id === actorUserId;
                return (
                  <tr key={administrator.id}>
                    <td className="px-5 py-4">
                      <p className="font-semibold">{administrator.email}</p>
                      {isCurrentActor && (
                        <p className="mt-1 text-[11px] font-semibold text-brand-600">Current account</p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-xs font-semibold tracking-tight">
                      {administrator.role === "SUPER_ADMIN" ? "Super admin" : "Operations admin"}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-[11px] font-semibold tracking-tight ${
                          administrator.status === "ACTIVE"
                            ? "bg-brand-50 text-brand-700"
                            : "bg-red-50 text-danger-500"
                        }`}
                      >
                        {administrator.status === "ACTIVE" ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-xs text-ink-500">
                      {formatPlatformDate(administrator.updatedAt ?? administrator.createdAt)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      {administrator.status === "ACTIVE" ? (
                        <button
                          type="button"
                          disabled={isCurrentActor}
                          title={isCurrentActor ? "You cannot disable your own account" : undefined}
                          onClick={() => beginAction(administrator, "disable")}
                          className="inline-flex items-center gap-2 rounded-full border border-red-200 px-3 py-2 text-xs font-semibold tracking-tight text-danger-500 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <UserRoundX aria-hidden="true" size={15} /> Disable
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => beginAction(administrator, "reactivate")}
                          className="inline-flex items-center gap-2 rounded-full border border-brand-100 px-3 py-2 text-xs font-semibold tracking-tight text-brand-700"
                        >
                          <UserRoundCheck aria-hidden="true" size={15} /> Reactivate
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pendingAction && (
        <form onSubmit={submitAction} className="border-t border-line bg-canvas/70 p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
            <label className="flex-1 text-sm font-semibold" htmlFor="administrator-action-reason">
              Reason to {pendingAction.action} {pendingAction.administrator.email}
              <textarea
                id="administrator-action-reason"
                required
                maxLength={500}
                rows={2}
                autoFocus
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 font-normal"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPendingAction(undefined)}
                className="rounded-full border border-line px-4 py-2.5 text-xs font-semibold tracking-tight"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={lifecycleMutation.isPending || !reason.trim()}
                className="rounded-full bg-board px-5 py-2.5 text-xs font-semibold tracking-tight text-white disabled:opacity-50"
              >
                {lifecycleMutation.isPending
                  ? "Applying"
                  : pendingAction.action === "disable"
                    ? "Confirm disablement"
                    : "Confirm reactivation"}
              </button>
            </div>
          </div>
          {lifecycleMutation.isError && (
            <p role="alert" className="mt-3 text-sm font-semibold text-danger-500">
              {errorMessage(lifecycleMutation.error, "The account status could not be changed.")}
            </p>
          )}
        </form>
      )}

      {administrators.data && (
        <PaginationControls page={page} totalPages={administrators.data.totalPages} onPageChange={setPage} />
      )}
    </section>
  );
}

function errorMessage(error: Error, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}
