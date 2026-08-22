import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("storefront shell is usable and has no serious accessibility violations", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: /MarketSquare/i }).first()).toBeVisible();
  await expect(page.getByRole("search")).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? "")),
  ).toEqual([]);
});
