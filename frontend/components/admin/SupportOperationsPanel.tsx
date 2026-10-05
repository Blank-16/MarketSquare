"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminErrorMessage } from "@/components/admin/adminPresentation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { hasStaffPermission, staffPermissions } from "@/lib/authorization";
import { supportService } from "@/services/supportService";
import type { SupportStatus } from "@/types/support";

export function SupportOperationsPanel() {
  const permissions = useAuthStore((state) => state.permissions);
  const queryClient = useQueryClient();
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const tickets = useQuery({
    queryKey: ["admin-support-tickets"],
    queryFn: () => supportService.listAdmin(),
    enabled: hasStaffPermission(permissions, staffPermissions.supportRead),
  });
  const reply = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: Extract<SupportStatus, "IN_PROGRESS" | "RESOLVED">;
    }) => supportService.reply(id, replies[id]?.trim() ?? "", status),
    onSuccess: (_, variables) => {
      setReplies((current) => ({ ...current, [variables.id]: "" }));
      void queryClient.invalidateQueries({ queryKey: ["admin-support-tickets"] });
    },
    onError: (cause: Error) => setError(adminErrorMessage(cause)),
  });

  if (!hasStaffPermission(permissions, staffPermissions.supportRead)) return null;

  return (
    <section className="surface-card mt-6 rounded-xl p-5">
      <h2 className="text-xl font-semibold tracking-tight">Customer support</h2>
      <p className="text-xs text-ink-500">
        Review account-linked requests and publish a reply to the customer.
      </p>
      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-danger-500">
          {error}
        </p>
      )}
      <div className="mt-5 divide-y divide-line">
        {tickets.data?.content.map((ticket) => (
          <article
            key={ticket.id}
            className="grid gap-4 py-5 first:pt-0 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)]"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold tracking-wider uppercase">
                <span className="text-brand-700">{ticket.category}</span>
                <span className="text-ink-500">#{ticket.id.slice(0, 8)}</span>
                <span className="rounded-full bg-slate-100 px-2 py-1 text-ink-700">
                  {ticket.status.replaceAll("_", " ")}
                </span>
              </div>
              <h3 className="mt-2 font-semibold tracking-tight">{ticket.subject}</h3>
              <p className="mt-2 whitespace-pre-line text-sm leading-6 text-ink-500">{ticket.message}</p>
              {ticket.orderId && (
                <p className="mt-2 font-mono text-xs text-ink-500">Order #{ticket.orderId.slice(0, 8)}</p>
              )}
              {ticket.adminResponse && (
                <p className="mt-3 rounded-xl bg-brand-50 p-3 text-sm leading-6">
                  <strong className="text-brand-700">Current reply:</strong> {ticket.adminResponse}
                </p>
              )}
            </div>
            <div>
              <label className="text-xs font-semibold">
                Reply
                <textarea
                  rows={4}
                  maxLength={5000}
                  value={replies[ticket.id] ?? ""}
                  onChange={(event) =>
                    setReplies((current) => ({ ...current, [ticket.id]: event.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-sm font-normal"
                />
              </label>
              <div className="mt-2 flex flex-wrap justify-end gap-2">
                <ReplyButton
                  label="Reply & keep open"
                  disabled={!replies[ticket.id]?.trim() || reply.isPending}
                  onClick={() => reply.mutate({ id: ticket.id, status: "IN_PROGRESS" })}
                />
                <ReplyButton
                  label="Reply & resolve"
                  primary
                  disabled={!replies[ticket.id]?.trim() || reply.isPending}
                  onClick={() => reply.mutate({ id: ticket.id, status: "RESOLVED" })}
                />
              </div>
            </div>
          </article>
        ))}
        {tickets.data?.content.length === 0 && (
          <p className="py-8 text-center text-sm text-ink-500">No customer support cases.</p>
        )}
      </div>
    </section>
  );
}

function ReplyButton({
  label,
  disabled,
  onClick,
  primary = false,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`rounded-full px-3 py-2 text-xs font-semibold disabled:opacity-40 ${primary ? "bg-primary text-on-primary" : "border border-line"}`}
    >
      {label}
    </button>
  );
}
