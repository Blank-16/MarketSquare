import { describe, expect, it } from "vitest";
import { clampCheckoutStep, highestReachableStep, isCheckoutStep, isShippingMethod } from "@/lib/checkout";

describe("checkout step guards", () => {
  it("blocks later steps until an address is chosen", () => {
    expect(highestReachableStep({ addressId: "" })).toBe(0);
    expect(clampCheckoutStep(2, { addressId: "" })).toBe(0);
    expect(clampCheckoutStep(1, { addressId: "a1" })).toBe(1);
    expect(clampCheckoutStep(2, { addressId: "a1" })).toBe(2);
  });

  it("validates persisted values", () => {
    expect(isCheckoutStep(2)).toBe(true);
    expect(isCheckoutStep(3)).toBe(false);
    expect(isCheckoutStep("1")).toBe(false);
    expect(isShippingMethod("EXPRESS")).toBe(true);
    expect(isShippingMethod("OVERNIGHT")).toBe(false);
  });
});
