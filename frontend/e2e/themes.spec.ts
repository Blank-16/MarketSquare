import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const themes = ["light", "dark"] as const;
const viewports = [
  { name: "desktop", width: 1280, height: 900 },
  { name: "mobile", width: 390, height: 844 },
] as const;
const routes = ["/", "/login", "/register", "/help", "/cart"] as const;
const visualChecksEnabled = process.env.E2E_VISUAL === "1";

for (const theme of themes) {
  for (const viewport of viewports) {
    test.describe(`${theme} theme on ${viewport.name}`, () => {
      test.use({ viewport: { width: viewport.width, height: viewport.height } });

      test.beforeEach(async ({ page }) => {
        await page.addInitScript((value) => window.localStorage.setItem("theme", value), theme);
      });

      for (const route of routes) {
        test(`${route} has no serious accessibility violations`, async ({ page }) => {
          await page.goto(route);
          await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
          const results = await new AxeBuilder({ page }).analyze();
          expect(
            results.violations.filter((violation) =>
              ["serious", "critical"].includes(violation.impact ?? ""),
            ),
          ).toEqual([]);
        });

        test(`${route} matches the visual baseline`, async ({ page }) => {
          test.skip(!visualChecksEnabled, "Set E2E_VISUAL=1 and generate baselines with --update-snapshots");
          await page.goto(route);
          await page.waitForLoadState("networkidle");
          await expect(page).toHaveScreenshot(`${theme}-${viewport.name}${route.replace(/\//g, "-")}.png`, {
            animations: "disabled",
            maxDiffPixelRatio: 0.02,
          });
        });
      }
    });
  }
}

test("theme toggle switches data-theme without moving the header", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("theme", "light"));
  await page.goto("/");
  const toggle = page.getByRole("switch");
  const before = await toggle.boundingBox();
  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  const after = await toggle.boundingBox();
  expect(after).toEqual(before);
});
