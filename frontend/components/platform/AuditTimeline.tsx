"use client";

import { useQuery } from "@tanstack/react-query";
import { Fingerprint, History } from "lucide-react";
import { useState } from "react";
import { PaginationControls } from "@/components/platform/PaginationControls";
import { formatAdminAuditAction, formatPlatformDate } from "@/lib/administration";
import { administrationService } from "@/services/administrationService";
import { ApiError } from "@/types/api-error";

export function AuditTimeline() {
  const [page, setPage] = useState(0);
  const auditEvents = useQuery({
    queryKey: ["platform", "audit-events", page],
    queryFn: () => administrationService.listAuditEvents(page),
  });

  return (
    <section className="surface-card overflow-hidden rounded-3xl" aria-labelledby="audit-heading">
      <div className="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-tight tracking-[0.14em] text-brand-600 uppercase">
            Security evidence
          </p>
          <h2 id="audit-heading" className="mt-1 text-xl font-semibold tracking-tight">
            Administrator audit trail
          </h2>
          <p className="mt-1 text-xs text-ink-500">
            Append-only records for every privileged identity transition.
          </p>
        </div>
        <History aria-hidden="true" className="text-brand-600" />
      </div>

      {auditEvents.isPending && (
        <p role="status" className="p-6 text-sm text-ink-500">
          Loading audit history
        </p>
      )}
      {auditEvents.isError && (
        <p role="alert" className="m-5 rounded-xl bg-red-50 p-4 text-sm font-semibold text-danger-500">
          {auditEvents.error instanceof ApiError
            ? auditEvents.error.message
            : "Audit history could not be loaded."}
        </p>
      )}
      {auditEvents.data?.content.length === 0 && (
        <p className="p-6 text-sm text-ink-500">No administrator audit events have been recorded.</p>
      )}
      <ol className="divide-y divide-line">
        {auditEvents.data?.content.map((event) => (
          <li key={event.id} className="grid gap-4 p-5 md:grid-cols-[180px_1fr]">
            <div>
              <p className="text-xs font-semibold tracking-tight text-ink-700">
                {formatPlatformDate(event.occurredAt)}
              </p>
              <p className="mt-1 flex items-center gap-1.5 font-mono text-[11px] text-ink-500">
                <Fingerprint aria-hidden="true" size={13} /> {event.correlationId}
              </p>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold tracking-tight">
                  {formatAdminAuditAction(event.action)}
                </h3>
                {event.previousState && event.newState && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[10px] font-semibold text-ink-700">
                    {event.previousState} {event.newState}
                  </span>
                )}
              </div>
              <p className="mt-2 text-sm leading-6 text-ink-700">{event.reason}</p>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-ink-500">
                <span>Actor {shortId(event.actorUserId)}</span>
                <span>
                  Target {event.targetType.toLowerCase().replaceAll("_", " ")} {shortId(event.targetId)}
                </span>
                <span>Source {event.sourceIp}</span>
              </div>
              <details className="mt-2 text-[11px] text-ink-500">
                <summary className="w-fit cursor-pointer font-semibold">Request metadata</summary>
                <p className="mt-1 break-all">{event.userAgent}</p>
              </details>
            </div>
          </li>
        ))}
      </ol>
      {auditEvents.data && (
        <PaginationControls page={page} totalPages={auditEvents.data.totalPages} onPageChange={setPage} />
      )}
    </section>
  );
}

function shortId(value: string): string {
  return value.length > 12 ? `${value.slice(0, 8)}` : value;
}
