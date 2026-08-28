import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const liveApiAvailable = Boolean(process.env.E2E_BASE_URL);

test("storefront shell is usable and has no serious accessibility violations", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: /MarketSquare/i }).first()).toBeVisible();
  await expect(page.getByRole("search")).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? "")),
  ).toEqual([]);
});

test("buyers can discover approved seller storefronts", async ({ page }) => {
  test.skip(!liveApiAvailable, "Requires the full marketplace stack");
  await page.goto("/stores");
  await expect(page.getByRole("heading", { name: /Meet the people behind the market/i })).toBeVisible();
  const storefrontLinks = page.getByRole("link", { name: "Visit storefront" });
  await expect(storefrontLinks.first()).toBeVisible();
  expect(await storefrontLinks.count()).toBeGreaterThanOrEqual(5);
  await storefrontLinks.first().click();
  await expect(page.getByRole("heading", { name: "Published listings" })).toBeVisible();
  await expect(page.getByText(/items$/)).toBeVisible();
});

test("search matches product brands as well as titles", async ({ page }) => {
  test.skip(!liveApiAvailable, "Requires the full marketplace stack");
  await page.goto("/?q=Solenne%20Home");
  await expect(page.getByRole("heading", { name: /Results for “Solenne Home”/i })).toBeVisible();
  await expect(page.getByText("Sculpted Ceramic Table Lamp", { exact: true })).toBeVisible();
});

test("help center exposes policies and an accessible support entry point", async ({ page }) => {
  await page.goto("/help");
  await expect(page.getByRole("heading", { name: /Clear answers/i })).toBeVisible();
  await expect(page.getByRole("heading", { name: "30-day return window" })).toBeVisible();
  await expect(page.locator("#contact").getByRole("link", { name: "Sign in" })).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? "")),
  ).toEqual([]);
});

test("signed-in buyers can reach account and address management", async ({ page }) => {
  test.skip(!liveApiAvailable, "Requires the full marketplace stack");
  await page.goto("/login?next=/account");
  await page.getByLabel("Email address").fill("buyer@demo.marketsquare.local");
  await page.getByLabel("Password").fill("Demo@12345");
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByText("buyer@demo.marketsquare.local")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Saved delivery addresses" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Change password" })).toBeVisible();
});

test("staff permissions grant access to marketplace operations", async ({ page }) => {
  test.skip(!liveApiAvailable, "Requires the full marketplace stack");
  await page.goto("/login?next=/admin");
  await page.getByLabel("Email address").fill("admin@demo.marketsquare.local");
  await page.getByLabel("Password").fill("Demo@12345");
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole("heading", { name: "Marketplace admin" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Seller moderation" })).toBeVisible();
});

test("super administrators can complete the staff invitation lifecycle", async ({ page }) => {
  test.skip(!liveApiAvailable, "Requires the full marketplace stack");
  test.setTimeout(90_000);
  const email = `browser-control-${Date.now()}@demo.marketsquare.local`;

  await page.goto("/login?next=/platform");
  await page.getByLabel("Email address").fill("owner@demo.marketsquare.local");
  await page.getByLabel("Password").fill("Demo@12345");
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/platform$/);
  await expect(page.getByRole("heading", { name: "Administrator accounts" })).toBeVisible();
  const accessibility = await new AxeBuilder({ page }).analyze();
  expect(
    accessibility.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? "")),
  ).toEqual([]);

  await page.getByLabel("Staff email").fill(email);
  await page.getByLabel("Business reason").fill("Verify the browser invitation lifecycle");
  await page.getByRole("button", { name: "Issue secure invitation" }).click();
  const activationPath = await page.getByLabel("Administrator activation link").inputValue();
  expect(activationPath).toMatch(/^\/staff\/invitations\/accept#token=/);

  await page.goto(activationPath);
  await page.getByLabel("Password", { exact: true }).fill("BrowserControl!2026");
  await page.getByLabel("Confirm password").fill("BrowserControl!2026");
  await page.getByRole("button", { name: "Activate administrator account" }).click();
  await expect(page.getByRole("heading", { name: "Your administrator account is ready." })).toBeVisible();
  await expect(page).not.toHaveURL(/token=/);

  await page.goto("/platform");
  const administratorRow = page.getByRole("row").filter({ hasText: email });
  await expect(administratorRow).toBeVisible();
  await administratorRow.getByRole("button", { name: "Disable" }).click();
  await page.getByLabel(`Reason to disable ${email}`).fill("Close the browser verification account");
  await page.getByRole("button", { name: "Confirm disablement" }).click();
  await expect(administratorRow.getByText("Disabled", { exact: true })).toBeVisible();
});
