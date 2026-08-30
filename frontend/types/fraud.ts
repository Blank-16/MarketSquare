import type { OrderStatus } from "@/types/order";

export type FraudReviewStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
export type FraudReviewDecision = "approve" | "reject";

export type FraudSignalCode =
  "HIGH_ORDER_VALUE" | "NEW_ACCOUNT" | "EXPRESS_SHIPPING" | "HIGH_ITEM_QUANTITY" | "FIRST_COMPLETED_ORDER";

export interface FraudSignal {
  code: FraudSignalCode;
  points: number;
  evidence: string;
}

export interface FraudReview {
  id: string;
  orderId: string;
  orderStatus: OrderStatus;
  status: FraudReviewStatus;
  riskScore: number;
  policyVersion: string;
  signals: FraudSignal[];
  orderTotal: number;
  currency: string;
  shippingMethod: "STANDARD" | "EXPRESS" | null;
  buyerEmail: string;
  orderCreatedAt: string;
  reviewedBy: string | null;
  decisionReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
}
