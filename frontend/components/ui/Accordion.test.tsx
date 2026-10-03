// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { AccordionSection } from "@/components/ui/Accordion";

afterEach(cleanup);

function Harness({ initiallyOpen = false }: { initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <AccordionSection id="reviews" title="Reviews" open={open} onToggle={() => setOpen((value) => !value)}>
      <button type="button">Write a review</button>
    </AccordionSection>
  );
}

describe("AccordionSection", () => {
  it("reflects state in aria-expanded and toggles", async () => {
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: /Reviews/ });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  it("marks collapsed content inert so it cannot take focus", async () => {
    render(<Harness />);
    const panel = screen.getByRole("region", { hidden: true });
    expect(panel).toHaveAttribute("inert");
    await userEvent.click(screen.getByRole("button", { name: /Reviews/ }));
    expect(panel).not.toHaveAttribute("inert");
  });

  it("returns focus to the trigger when collapsing with focus inside", async () => {
    render(<Harness initiallyOpen />);
    const inner = screen.getByRole("button", { name: "Write a review" });
    inner.focus();
    await userEvent.click(screen.getByRole("button", { name: /Reviews/ }));
    expect(screen.getByRole("button", { name: /Reviews/ })).toHaveFocus();
  });
});
