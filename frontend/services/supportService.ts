import { api } from "@/lib/api";
import type { Page } from "@/types/catalog";
import type { SupportStatus, SupportTicket, SupportTicketPayload } from "@/types/support";

export const supportService = {
  list: (page = 0, size = 20) => api.get<Page<SupportTicket>>(`/support/tickets?page=${page}&size=${size}`),
  create: (payload: SupportTicketPayload) => api.post<SupportTicket>("/support/tickets", payload),
  listAdmin: (page = 0, size = 30) =>
    api.get<Page<SupportTicket>>(`/admin/support/tickets?page=${page}&size=${size}`),
  reply: (id: string, response: string, status: SupportStatus) =>
    api.patch<SupportTicket>(`/admin/support/tickets/${id}`, { response, status }),
};
