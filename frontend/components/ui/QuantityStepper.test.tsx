// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QuantityStepper, clampQuantity } from "@/components/ui/QuantityStepper";

afterEach(cleanup);

describe("QuantityStepper", () => {
  it("clamps values", () => {
    expect(clampQuantity(0, 1, 5)).toBe(1);
    expect(clampQuantity(9, 1, 5)).toBe(5);
    expect(clampQuantity(3, 1, 0)).toBe(1);
  });

  it("steps within bounds and disables at the limits", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<QuantityStepper value={1} max={2} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Decrease quantity" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Increase quantity" }));
    expect(onChange).toHaveBeenCalledWith(2);

    rerender(<QuantityStepper value={2} max={2} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Increase quantity" })).toBeDisabled();
  });

  it("clamps a displayed value that exceeds the maximum", () => {
    render(<QuantityStepper value={9} max={3} onChange={() => undefined} />);
    expect(screen.getByRole("status")).toHaveTextContent("3");
  });

  it("disables both controls when disabled", () => {
    render(<QuantityStepper value={2} max={5} disabled onChange={() => undefined} />);
    for (const button of screen.getAllByRole("button")) expect(button).toBeDisabled();
  });
});
