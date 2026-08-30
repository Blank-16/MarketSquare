import { describe, expect, it } from "vitest";
import { fraudSignalLabel } from "@/lib/fraud";

describe("fraud review presentation", () => {
  it("translates internal policy codes into operator-readable labels", () => {
    expect(fraudSignalLabel("HIGH_ORDER_VALUE")).toBe("High order value");
    expect(fraudSignalLabel("FIRST_COMPLETED_ORDER")).toBe("First captured order");
  });
});
