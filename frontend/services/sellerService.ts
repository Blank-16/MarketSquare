import { api } from "@/lib/api";
import type { Seller } from "@/types/seller";

export const sellerService = {
  register: (storeName: string) => api.post<Seller>("/sellers/register", { storeName }),
  me: () => api.get<Seller>("/sellers/me"),
  getById: (id: string) => api.get<Seller>(`/sellers/${id}`),
  getByUserId: (userId: string) => api.get<Seller>(`/sellers/by-user/${userId}`),
};
