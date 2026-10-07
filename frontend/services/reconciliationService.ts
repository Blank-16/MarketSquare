import { api } from "@/lib/api";
import type { PaymentDriftReport } from "@/types/reconciliation";

export const reconciliationService = {
  drift: () => api.get<PaymentDriftReport>("/admin/payments/drift"),
};
