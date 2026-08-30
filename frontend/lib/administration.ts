import type { AdminAuditAction } from "@/types/administration";

const auditActionLabels: Record<AdminAuditAction, string> = {
  ADMIN_INVITED: "Administrator invited",
  ADMIN_INVITATION_ACCEPTED: "Invitation accepted",
  ADMIN_INVITATION_REVOKED: "Invitation revoked",
  ADMIN_DISABLED: "Administrator disabled",
  ADMIN_REACTIVATED: "Administrator reactivated",
  FRAUD_REVIEW_APPROVED: "Fraud review approved",
  FRAUD_REVIEW_REJECTED: "Fraud review rejected",
};

export function buildInvitationActivationPath(token: string): string {
  return `/staff/invitations/accept#token=${encodeURIComponent(token)}`;
}

export function formatAdminAuditAction(action: AdminAuditAction): string {
  return auditActionLabels[action];
}

export function formatPlatformDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
