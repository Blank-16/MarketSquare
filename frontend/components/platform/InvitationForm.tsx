"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Copy, KeyRound, MailPlus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { buildInvitationActivationPath } from "@/lib/administration";
import { administrationService } from "@/services/administrationService";
import type { AdministratorRole } from "@/types/administration";
import { ApiError } from "@/types/api-error";

export function InvitationForm() {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AdministratorRole>("ADMIN");
  const [reason, setReason] = useState("");
  const [copyStatus, setCopyStatus] = useState<string>();
  const inviteMutation = useMutation({
    mutationFn: administrationService.inviteAdministrator,
    gcTime: 0,
    onSuccess: async () => {
      setEmail("");
      setReason("");
      setCopyStatus(undefined);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["platform", "invitations"] }),
        queryClient.invalidateQueries({ queryKey: ["platform", "audit-events"] }),
      ]);
    },
  });

  function submitInvitation(event: FormEvent) {
    event.preventDefault();
    inviteMutation.mutate({ email: email.trim(), role, reason: reason.trim() });
  }

  async function copyActivationLink() {
    if (!inviteMutation.data) return;
    const path = buildInvitationActivationPath(inviteMutation.data.activationToken);
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).toString());
      setCopyStatus("Activation link copied");
    } catch {
      setCopyStatus("Copy failed. Select and copy the link manually.");
    }
  }

  const activationPath = inviteMutation.data
    ? buildInvitationActivationPath(inviteMutation.data.activationToken)
    : undefined;

  return (
    <div className="border-b border-line lg:border-r lg:border-b-0">
      <form onSubmit={submitInvitation} className="p-5">
        <label className="block text-sm font-semibold" htmlFor="invitation-email">
          Staff email
          <input
            id="invitation-email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-2 h-11 w-full rounded-xl border border-line bg-surface px-4 font-normal"
          />
        </label>
        <label className="mt-4 block text-sm font-semibold" htmlFor="invitation-role">
          Access level
          <select
            id="invitation-role"
            value={role}
            onChange={(event) => setRole(event.target.value as AdministratorRole)}
            className="mt-2 h-11 w-full rounded-xl border border-line bg-surface px-4 font-normal"
          >
            <option value="ADMIN">Operations admin</option>
            <option value="SUPER_ADMIN">Super administrator</option>
          </select>
        </label>
        <label className="mt-4 block text-sm font-semibold" htmlFor="invitation-reason">
          Business reason
          <textarea
            id="invitation-reason"
            required
            maxLength={500}
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className="mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 font-normal"
          />
        </label>
        {inviteMutation.isError && (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-danger-500">
            {inviteMutation.error instanceof ApiError
              ? inviteMutation.error.message
              : "The invitation could not be created."}
          </p>
        )}
        <button
          type="submit"
          disabled={inviteMutation.isPending || !email.trim() || !reason.trim()}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold tracking-tight text-on-primary hover:bg-primary-hover disabled:opacity-50"
        >
          <MailPlus aria-hidden="true" size={17} />
          {inviteMutation.isPending ? "Issuing invitation" : "Issue secure invitation"}
        </button>
      </form>

      {activationPath && (
        <div className="border-t border-accent-400 bg-amber-50 p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-400 text-on-accent">
              <KeyRound aria-hidden="true" size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold tracking-tight">Copy this activation link now</p>
              <p className="mt-1 text-xs leading-5 text-ink-700">
                It will not appear again after this notice is dismissed or the page is closed.
              </p>
            </div>
            <button
              type="button"
              aria-label="Dismiss activation link"
              onClick={() => inviteMutation.reset()}
              className="grid h-8 w-8 place-items-center rounded-full hover:bg-black/5"
            >
              <X aria-hidden="true" size={16} />
            </button>
          </div>
          <input
            readOnly
            aria-label="Administrator activation link"
            value={activationPath}
            onFocus={(event) => event.currentTarget.select()}
            className="mt-4 h-11 w-full rounded-xl border border-amber-300 bg-surface px-3 font-mono text-xs"
          />
          <button
            type="button"
            onClick={() => void copyActivationLink()}
            className="mt-3 inline-flex items-center gap-2 rounded-full bg-board px-4 py-2 text-xs font-semibold tracking-tight text-white"
          >
            <Copy aria-hidden="true" size={14} /> Copy complete link
          </button>
          {copyStatus && (
            <p role="status" className="mt-2 text-xs font-semibold text-ink-700">
              {copyStatus}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
