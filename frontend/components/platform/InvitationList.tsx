"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import { PaginationControls } from "@/components/platform/PaginationControls";
import { formatPlatformDate } from "@/lib/administration";
import { administrationService } from "@/services/administrationService";
import type { AdminInvitation } from "@/types/administration";
import { ApiError } from "@/types/api-error";

export function InvitationList() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [revokeTarget, setRevokeTarget] = useState<AdminInvitation>();
  const [revokeReason, setRevokeReason] = useState("");
  const invitations = useQuery({
    queryKey: ["platform", "invitations", page],
    queryFn: () => administrationService.listInvitations(page),
  });
  const revokeMutation = useMutation({
    mutationFn: ({ invitationId, reason }: { invitationId: string; reason: string }) =>
      administrationService.revokeInvitation(invitationId, reason),
    onSuccess: async () => {
      setRevokeTarget(undefined);
      setRevokeReason("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["platform", "invitations"] }),
        queryClient.invalidateQueries({ queryKey: ["platform", "audit-events"] }),
      ]);
    },
  });

  function submitRevocation(event: FormEvent) {
    event.preventDefault();
    if (!revokeTarget || !revokeReason.trim()) return;
    revokeMutation.mutate({ invitationId: revokeTarget.id, reason: revokeReason.trim() });
  }

  return (
    <div>
      {invitations.isPending && (
        <p role="status" className="p-5 text-sm text-ink-500">
          Loading invitations
        </p>
      )}
      {invitations.isError && (
        <p role="alert" className="m-5 rounded-xl bg-red-50 p-4 text-sm font-semibold text-danger-500">
          {invitations.error instanceof ApiError
            ? invitations.error.message
            : "Invitations could not be loaded."}
        </p>
      )}
      {invitations.data?.content.length === 0 && (
        <p className="p-5 text-sm text-ink-500">No staff invitations have been issued.</p>
      )}
      <div className="divide-y divide-line">
        {invitations.data?.content.map((invitation) => (
          <article key={invitation.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold tracking-tight">{invitation.email}</p>
              <p className="mt-1 text-xs text-ink-500">
                {invitation.role === "SUPER_ADMIN" ? "Super administrator" : "Operations admin"}, Expires{" "}
                {formatPlatformDate(invitation.expiresAt)}
              </p>
            </div>
            <span
              className={`w-fit rounded-full px-3 py-1 text-[11px] font-semibold tracking-tight ${statusTone(invitation.status)}`}
            >
              {invitation.status.toLowerCase()}
            </span>
            {invitation.status === "PENDING" && (
              <button
                type="button"
                onClick={() => {
                  revokeMutation.reset();
                  setRevokeReason("");
                  setRevokeTarget(invitation);
                }}
                className="inline-flex w-fit items-center gap-1.5 text-xs font-semibold tracking-tight text-danger-500"
              >
                <ShieldAlert aria-hidden="true" size={15} /> Revoke
              </button>
            )}
          </article>
        ))}
      </div>
      {invitations.data && (
        <PaginationControls page={page} totalPages={invitations.data.totalPages} onPageChange={setPage} />
      )}

      {revokeTarget && (
        <form onSubmit={submitRevocation} className="border-t border-line bg-red-50/60 p-5">
          <label className="block text-sm font-semibold" htmlFor="invitation-revoke-reason">
            Reason to revoke the invitation for {revokeTarget.email}
            <textarea
              id="invitation-revoke-reason"
              required
              autoFocus
              maxLength={500}
              rows={2}
              value={revokeReason}
              onChange={(event) => setRevokeReason(event.target.value)}
              className="mt-2 w-full rounded-xl border border-red-200 bg-surface px-4 py-3 font-normal"
            />
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={revokeMutation.isPending || !revokeReason.trim()}
              className="rounded-full bg-danger-500 px-5 py-2.5 text-xs font-semibold tracking-tight text-on-status disabled:opacity-50"
            >
              {revokeMutation.isPending ? "Revoking" : "Confirm revocation"}
            </button>
            <button
              type="button"
              onClick={() => setRevokeTarget(undefined)}
              className="rounded-full border border-line bg-surface px-4 py-2.5 text-xs font-semibold tracking-tight"
            >
              Cancel
            </button>
            {revokeMutation.isError && (
              <p role="alert" className="text-sm font-semibold text-danger-500">
                {revokeMutation.error instanceof ApiError
                  ? revokeMutation.error.message
                  : "The invitation could not be revoked."}
              </p>
            )}
          </div>
        </form>
      )}
    </div>
  );
}

function statusTone(status: AdminInvitation["status"]): string {
  if (status === "PENDING") return "bg-amber-100 text-amber-800";
  if (status === "ACCEPTED") return "bg-brand-50 text-brand-700";
  return "bg-slate-100 text-ink-500";
}
