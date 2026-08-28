import { api } from "@/lib/api";
import type {
  AdminAuditEvent,
  AdminInvitation,
  AdminInvitationCreated,
  Administrator,
  InviteAdministratorPayload,
} from "@/types/administration";
import type { Page } from "@/types/catalog";

export const administrationService = {
  listAdministrators: (page = 0, size = 30) =>
    api.get<Page<Administrator>>(`/platform/administrators?page=${page}&size=${size}`),
  disableAdministrator: (administratorId: string, reason: string) =>
    api.post<Administrator>(`/platform/administrators/${administratorId}/disable`, { reason }),
  reactivateAdministrator: (administratorId: string, reason: string) =>
    api.post<Administrator>(`/platform/administrators/${administratorId}/reactivate`, { reason }),
  listInvitations: (page = 0, size = 30) =>
    api.get<Page<AdminInvitation>>(`/platform/admin-invitations?page=${page}&size=${size}`),
  inviteAdministrator: (payload: InviteAdministratorPayload) =>
    api.post<AdminInvitationCreated>("/platform/admin-invitations", payload),
  revokeInvitation: (invitationId: string, reason: string) =>
    api.post<void>(`/platform/admin-invitations/${invitationId}/revoke`, { reason }),
  listAuditEvents: (page = 0, size = 50) =>
    api.get<Page<AdminAuditEvent>>(`/platform/audit-events?page=${page}&size=${size}`),
  acceptInvitation: (token: string, password: string) =>
    api.post<void>("/auth/admin-invitations/accept", { token, password }),
};
