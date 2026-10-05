import { RotateCcw, TriangleAlert } from "lucide-react";
import { formatMoney } from "@/components/admin/adminPresentation";
import type { FraudReview } from "@/types/fraud";

interface FraudRefundRetryCardProps {
  review: FraudReview;
  canManage: boolean;
  retryPending: boolean;
  onRetry: () => void;
}

export function FraudRefundRetryCard({
  review,
  canManage,
  retryPending,
  onRetry,
}: FraudRefundRetryCardProps) {
  return (
    <article className="flex flex-wrap items-center justify-between gap-4 p-5">
      <div>
        <p className="flex items-center gap-2 text-sm font-semibold tracking-tight text-danger-500">
          <TriangleAlert aria-hidden="true" size={16} /> Refund needs another provider attempt
        </p>
        <p className="mt-2 font-mono text-xs font-semibold text-ink-500">
          Order #{review.orderId.slice(0, 8)}
        </p>
        <p className="mt-1 text-sm text-ink-500">
          {review.buyerEmail}, {formatMoney(review.orderTotal, review.currency)}
        </p>
        <p className="mt-2 max-w-2xl text-xs leading-5 text-ink-500">
          The rejection and inventory release are recorded. Retrying uses the order-scoped idempotency key, so
          a repeated provider response cannot create a second refund.
        </p>
        {review.decisionReason && (
          <p className="mt-2 text-xs text-ink-500">Original decision: {review.decisionReason}</p>
        )}
      </div>
      {canManage ? (
        <button
          type="button"
          disabled={retryPending}
          onClick={onRetry}
          className="inline-flex items-center gap-2 rounded-xl bg-board px-4 py-2 text-xs font-semibold tracking-tight text-white disabled:opacity-40"
        >
          <RotateCcw aria-hidden="true" size={15} /> Retry full refund
        </button>
      ) : (
        <p className="text-xs font-semibold text-ink-500">Refund management permission is required.</p>
      )}
    </article>
  );
}
