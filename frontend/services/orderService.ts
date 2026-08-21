import { api } from "@/lib/api";
import type { CheckoutPayload, Order } from "@/types/order";
import type { Page } from "@/types/catalog";

export const orderService = {
  checkout: (payload: CheckoutPayload) => api.post<Order>("/orders", payload),
  getById: (id: string) => api.get<Order>(`/orders/${id}`),
  list: (status?: string, page = 0, size = 20) => {
    const search = new URLSearchParams({ page: String(page), size: String(size) });
    if (status) {
      search.set("status", status);
    }
    return api.get<Page<Order>>(`/orders?${search.toString()}`);
  },
  cancel: (id: string) => api.post<void>(`/orders/${id}/cancel`),
  requestReturn: (id: string) => api.post<void>(`/orders/${id}/returns`),
  listSeller: (page = 0, size = 20) => api.get<Page<Order>>(`/seller/orders?page=${page}&size=${size}`),
  listAdmin: (page = 0, size = 30) => api.get<Page<Order>>(`/admin/orders?page=${page}&size=${size}`),
  process: (id: string) => api.post<void>(`/admin/orders/${id}/process`),
  ship: (id: string, trackingNumber: string) =>
    api.post<void>(`/admin/orders/${id}/ship`, { trackingNumber }),
  deliver: (id: string) => api.post<void>(`/admin/orders/${id}/deliver`),
  acceptReturn: (id: string) => api.post<void>(`/admin/orders/${id}/returns/accept`),
  refund: (id: string) => api.post<void>(`/admin/orders/${id}/refund`),
};
