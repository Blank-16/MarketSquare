import { CircleCheck, RotateCcw, TriangleAlert } from "lucide-react";
import { formatMoney } from "@/components/admin/adminPresentation";
import { fraudSignalLabel } from "@/lib/fraud";
import type { FraudReview } from "@/types/fraud";

interface FraudReviewCardProps {
  review: FraudReview;
  canManage: boolean;
  reason: string;
  confirmingRejection: boolean;
  decisionPending: boolean;
  onReasonChange: (value: string) => void;
  onApprove: () => void;
  onRequestRejection: () => void;
  onConfirmRejection: () => void;
  onCancelRejection: () => void;
}

export function FraudReviewCard({
  review,
  canManage,
  reason,
  confirmingRejection,
  decisionPending,
  onReasonChange,
  onApprove,
  onRequestRejection,
  onConfirmRejection,
  onCancelRejection,
}: FraudReviewCardProps) {
  return (
    <article className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.55fr)]">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold tracking-tight text-amber-900">
            Policy score {review.riskScore}/100
          </span>
          <span className="font-mono text-xs font-semibold text-ink-500">#{review.orderId.slice(0, 8)}</span>
          <span className="text-xs font-semibold text-ink-500">{review.policyVersion}</span>
        </div>
        <p className="mt-3 font-semibold tracking-tight">{review.buyerEmail}</p>
        <p className="mt-1 text-sm text-ink-500">
          {formatMoney(review.orderTotal, review.currency)}, {review.shippingMethod ?? "STANDARD"} shipping ·{" "}
          {new Date(review.orderCreatedAt).toLocaleString()}
        </p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {review.signals.map((signal) => (
            <li key={signal.code} className="rounded-xl border border-line bg-canvas p-3">
              <p className="flex items-center justify-between gap-2 text-xs font-semibold tracking-tight">
                {fraudSignalLabel(signal.code)} <span className="text-amber-700">+{signal.points}</span>
              </p>
              <p className="mt-1 text-xs leading-5 text-ink-500">{signal.evidence}</p>
            </li>
          ))}
        </ul>
      </div>
      {canManage && (
        <div>
          <label className="text-xs font-semibold tracking-tight">
            Decision reason
            <textarea
              rows={4}
              required
              maxLength={500}
              value={reason}
              onChange={(event) => onReasonChange(event.target.value)}
              className="mt-1 w-full rounded-xl border border-line px-3 py-2 text-sm font-normal"
              placeholder="Record the evidence used for this decision"
            />
          </label>
          {confirmingRejection ? (
            <RejectionConfirmation
              disabled={!reason.trim() || decisionPending}
              decisionPending={decisionPending}
              onConfirm={onConfirmRejection}
              onCancel={onCancelRejection}
            />
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              <DecisionButton primary disabled={!reason.trim() || decisionPending} onClick={onApprove}>
                <CircleCheck aria-hidden="true" size={15} /> Approve fulfillment
              </DecisionButton>
              <DecisionButton
                danger
                disabled={!reason.trim() || decisionPending}
                onClick={onRequestRejection}
              >
                <RotateCcw aria-hidden="true" size={15} /> Reject and refund
              </DecisionButton>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function RejectionConfirmation({
  disabled,
  decisionPending,
  onConfirm,
  onCancel,
}: {
  disabled: boolean;
  decisionPending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3">
      <p className="flex gap-2 text-xs font-semibold text-danger-500">
        <TriangleAlert aria-hidden="true" className="shrink-0" size={16} /> This cancels the order, releases
        inventory, and requests a full refund.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <DecisionButton danger disabled={disabled} onClick={onConfirm}>
          Confirm rejection and refund
        </DecisionButton>
        <DecisionButton disabled={decisionPending} onClick={onCancel}>
          Keep under review
        </DecisionButton>
      </div>
    </div>
  );
}

function DecisionButton({
  children,
  disabled,
  onClick,
  primary = false,
  danger = false,
}: {
  children: React.ReactNode;
  disabled: boolean;
  onClick: () => void;
  primary?: boolean;
  danger?: boolean;
}) {
  const color = primary
    ? "bg-success-500 text-on-status"
    : danger
      ? "border border-danger-500 text-danger-500"
      : "border border-line";
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold tracking-tight disabled:opacity-40 ${color}`}
    >
      {children}
    </button>
  );
}
