import { api } from "@/lib/api";
import type { Page } from "@/types/catalog";
import type { FraudReview, FraudReviewDecision, FraudReviewStatus } from "@/types/fraud";

export const fraudService = {
  list: (status: FraudReviewStatus = "PENDING", page = 0, size = 30) =>
    api.get<Page<FraudReview>>(`/admin/fraud-reviews?status=${status}&page=${page}&size=${size}`),
  listRefundRetries: (page = 0, size = 30) =>
    api.get<Page<FraudReview>>(`/admin/fraud-reviews/refund-retries?page=${page}&size=${size}`),
  decide: (reviewId: string, decision: FraudReviewDecision, reason: string) =>
    api.post<void>(`/admin/fraud-reviews/${reviewId}/${decision}`, { reason }),
};
