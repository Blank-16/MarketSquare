import type { FraudSignalCode } from "@/types/fraud";

const signalLabels: Record<FraudSignalCode, string> = {
  HIGH_ORDER_VALUE: "High order value",
  NEW_ACCOUNT: "Recently created account",
  EXPRESS_SHIPPING: "Express fulfillment",
  HIGH_ITEM_QUANTITY: "High item quantity",
  FIRST_COMPLETED_ORDER: "First captured order",
};

export function fraudSignalLabel(code: FraudSignalCode): string {
  return signalLabels[code];
}
