import { api } from "@/lib/api";
import type { Promotion, PromotionPayload } from "@/types/promotion";

export const promotionService = {
  list: () => api.get<Promotion[]>("/admin/promotions"),
  create: (payload: PromotionPayload) => api.post<Promotion>("/admin/promotions", payload),
  update: (id: string, payload: PromotionPayload) => api.put<Promotion>(`/admin/promotions/${id}`, payload),
  remove: (id: string) => api.delete<void>(`/admin/promotions/${id}`),
};
