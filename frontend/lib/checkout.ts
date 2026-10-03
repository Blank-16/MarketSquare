import type { CheckoutPayload } from "@/types/order";

export type CheckoutStep = 0 | 1 | 2;
export type ShippingMethod = CheckoutPayload["shippingMethod"];

export const CHECKOUT_LAST_STEP: CheckoutStep = 2;

export function isCheckoutStep(value: unknown): value is CheckoutStep {
  return value === 0 || value === 1 || value === 2;
}

export function isShippingMethod(value: unknown): value is ShippingMethod {
  return value === "STANDARD" || value === "EXPRESS";
}

/** A step is reachable only when every earlier step has its required input. */
export function highestReachableStep(input: { addressId: string }): CheckoutStep {
  return input.addressId ? CHECKOUT_LAST_STEP : 0;
}

export function clampCheckoutStep(requested: CheckoutStep, input: { addressId: string }): CheckoutStep {
  return Math.min(requested, highestReachableStep(input)) as CheckoutStep;
}
