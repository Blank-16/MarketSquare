import axe from "axe-core";
import { expect } from "vitest";

/**
 * Runs axe-core against rendered markup. jsdom has no layout engine, so colour contrast is skipped
 * here; contrast is covered by lib/contrast.test.ts and the Playwright run in e2e/themes.spec.ts.
 */
export async function expectNoAxeViolations(container: Element): Promise<void> {
  const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  const summary = results.violations.map(
    (violation) =>
      `${violation.id}: ${violation.help} (${violation.nodes.map((node) => node.target.join(" ")).join(", ")})`,
  );
  expect(summary).toEqual([]);
}
