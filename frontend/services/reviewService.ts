import { api } from "@/lib/api";
import type { Page } from "@/types/catalog";
import type { Review, ReviewPayload } from "@/types/review";

export const reviewService = {
  create: (payload: ReviewPayload) => api.post<Review>("/reviews", payload),
  listByProduct: (productId: string, page = 0, size = 20) =>
    api.get<Page<Review>>(`/reviews?productId=${productId}&page=${page}&size=${size}`),
};
