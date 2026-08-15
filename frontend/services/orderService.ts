import { api } from "@/lib/api";
import type { Order } from "@/types/order";
import type { Page } from "@/types/catalog";

export const orderService = {
  checkout: () => api.post<Order>("/orders"),
  getById: (id: string) => api.get<Order>(`/orders/${id}`),
  list: (status?: string, page = 0, size = 20) => {
    const search = new URLSearchParams({ page: String(page), size: String(size) });
    if (status) {
      search.set("status", status);
    }
    return api.get<Page<Order>>(`/orders?${search.toString()}`);
  },
};
