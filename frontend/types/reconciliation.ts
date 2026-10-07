export interface PaymentDriftItem {
  orderId: string;
  paymentId: string | null;
  driftType: string;
  orderStatus: string;
  paymentStatus: string | null;
  since: string;
}

export interface PaymentDriftReport {
  total: number;
  countsByType: Record<string, number>;
  items: PaymentDriftItem[];
}
