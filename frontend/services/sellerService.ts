import { api } from "@/lib/api";
import type { Seller } from "@/types/seller";
import type { Page } from "@/types/catalog";

export const sellerService = {
  register: (storeName: string) => api.post<Seller>("/sellers/register", { storeName }),
  me: () => api.get<Seller>("/sellers/me"),
  getById: (id: string) => api.get<Seller>(`/sellers/${id}`),
  list: (page = 0, size = 24) => api.get<Page<Seller>>(`/sellers?page=${page}&size=${size}`),
  listAdmin: (page = 0, size = 30) => api.get<Page<Seller>>(`/admin/sellers?page=${page}&size=${size}`),
  approve: (id: string) => api.post<void>(`/admin/sellers/${id}/approve`),
  suspend: (id: string) => api.post<void>(`/admin/sellers/${id}/suspend`),
};
