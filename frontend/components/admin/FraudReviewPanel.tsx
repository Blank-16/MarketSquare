"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import { FraudReviewCard } from "@/components/admin/FraudReviewCard";
import { FraudRefundRetryCard } from "@/components/admin/FraudRefundRetryCard";
import { adminErrorMessage } from "@/components/admin/adminPresentation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { hasStaffPermission, staffPermissions } from "@/lib/authorization";
import { fraudService } from "@/services/fraudService";
import type { FraudReviewDecision } from "@/types/fraud";

interface FraudDecisionVariables {
  id: string;
  kind: FraudReviewDecision;
  reason: string;
}

export function FraudReviewPanel() {
  const permissions = useAuthStore((state) => state.permissions);
  const canRead = hasStaffPermission(permissions, staffPermissions.fraudRead);
  const canManage = hasStaffPermission(permissions, staffPermissions.fraudManage);
  const queryClient = useQueryClient();
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [pendingRejection, setPendingRejection] = useState<string>();
  const [error, setError] = useState<string>();
  const reviews = useQuery({
    queryKey: ["admin-fraud-reviews", "PENDING"],
    queryFn: () => fraudService.list(),
    enabled: canRead,
  });
  const refundRetries = useQuery({
    queryKey: ["admin-fraud-reviews", "REFUND_RETRIES"],
    queryFn: () => fraudService.listRefundRetries(),
    enabled: canRead,
  });
  const decision = useMutation({
    mutationFn: ({ id, kind, reason }: FraudDecisionVariables) => fraudService.decide(id, kind, reason),
    onMutate: () => setError(undefined),
    onSuccess: (_, variables) => {
      setReasons((current) => ({ ...current, [variables.id]: "" }));
      setPendingRejection(undefined);
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-fraud-reviews"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-orders"] }),
        queryClient.invalidateQueries({ queryKey: ["platform-audit-events"] }),
      ]);
    },
    onError: (cause: Error) => setError(adminErrorMessage(cause)),
  });

  if (!canRead) return null;

  return (
    <section className="surface-card mt-6 overflow-hidden rounded-xl" aria-labelledby="fraud-review-title">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line p-5">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold tracking-wider text-amber-700 uppercase">
            <ShieldAlert aria-hidden="true" size={16} /> Payment protection
          </p>
          <h2 id="fraud-review-title" className="mt-1 text-xl font-semibold tracking-tight">
            Fraud review queue
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-ink-500">
            Policy points prioritize manual review; they are deterministic signals, not a probability of
            fraud.
          </p>
        </div>
        <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold tracking-tight text-amber-800">
          {reviews.data?.totalElements ?? 0} pending, {refundRetries.data?.totalElements ?? 0} refund retries
        </span>
      </div>
      {error && (
        <p role="alert" className="m-5 rounded-xl bg-red-50 p-3 text-sm font-semibold text-danger-500">
          {error}
        </p>
      )}
      {(reviews.isLoading || refundRetries.isLoading) && (
        <p role="status" className="p-8 text-center text-sm text-ink-500">
          Loading risk reviews
        </p>
      )}
      {(reviews.isError || refundRetries.isError) && (
        <div className="p-8 text-center text-sm">
          <p className="font-semibold">Risk reviews could not be loaded.</p>
          <button
            type="button"
            onClick={() => void Promise.all([reviews.refetch(), refundRetries.refetch()])}
            className="mt-3 font-semibold tracking-tight text-brand-700"
          >
            Try again
          </button>
        </div>
      )}
      <div className="divide-y divide-line">
        {reviews.data?.content.map((review) => (
          <FraudReviewCard
            key={review.id}
            review={review}
            canManage={canManage}
            reason={reasons[review.id] ?? ""}
            confirmingRejection={pendingRejection === review.id}
            decisionPending={decision.isPending}
            onReasonChange={(reason) => setReasons((current) => ({ ...current, [review.id]: reason }))}
            onApprove={() =>
              decision.mutate({ id: review.id, kind: "approve", reason: reasons[review.id]?.trim() ?? "" })
            }
            onRequestRejection={() => setPendingRejection(review.id)}
            onConfirmRejection={() =>
              decision.mutate({ id: review.id, kind: "reject", reason: reasons[review.id]?.trim() ?? "" })
            }
            onCancelRejection={() => setPendingRejection(undefined)}
          />
        ))}
      </div>
      {(refundRetries.data?.content.length ?? 0) > 0 && (
        <div className="border-t border-line">
          <p className="bg-red-50 px-5 py-3 text-xs font-semibold tracking-wider text-danger-500 uppercase">
            Provider retry required
          </p>
          <div className="divide-y divide-line">
            {refundRetries.data?.content.map((review) => (
              <FraudRefundRetryCard
                key={review.id}
                review={review}
                canManage={canManage}
                retryPending={decision.isPending}
                onRetry={() =>
                  decision.mutate({
                    id: review.id,
                    kind: "reject",
                    reason: review.decisionReason ?? "Retry the previously authorized full refund",
                  })
                }
              />
            ))}
          </div>
        </div>
      )}
      {reviews.data?.content.length === 0 &&
        refundRetries.data?.content.length === 0 &&
        !reviews.isLoading &&
        !refundRetries.isLoading && (
          <p className="p-8 text-center text-sm text-ink-500">
            No paid orders are waiting for manual review.
          </p>
        )}
    </section>
  );
}
