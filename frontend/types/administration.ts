import type { UserRole } from "@/types/auth";

export type AdministratorRole = Extract<UserRole, "ADMIN" | "SUPER_ADMIN">;
export type AccountStatus = "ACTIVE" | "DISABLED";
export type AdminInvitationStatus = "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
export type AdminAuditAction =
  | "ADMIN_INVITED"
  | "ADMIN_INVITATION_ACCEPTED"
  | "ADMIN_INVITATION_REVOKED"
  | "ADMIN_DISABLED"
  | "ADMIN_REACTIVATED"
  | "FRAUD_REVIEW_APPROVED"
  | "FRAUD_REVIEW_REJECTED";

export interface Administrator {
  id: string;
  email: string;
  role: AdministratorRole;
  status: AccountStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AdminInvitation {
  id: string;
  email: string;
  role: AdministratorRole;
  status: AdminInvitationStatus;
  invitedBy: string;
  expiresAt: string;
  createdAt: string;
}

export interface AdminInvitationCreated {
  invitation: AdminInvitation;
  activationToken: string;
}

export interface AdminAuditEvent {
  id: string;
  actorUserId: string;
  action: AdminAuditAction;
  targetType: string;
  targetId: string;
  reason: string;
  previousState: string | null;
  newState: string | null;
  correlationId: string;
  sourceIp: string;
  userAgent: string;
  occurredAt: string;
}

export interface InviteAdministratorPayload {
  email: string;
  role: AdministratorRole;
  reason: string;
}
