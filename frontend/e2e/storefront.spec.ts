import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createHmac } from "node:crypto";

const liveApiAvailable = Boolean(process.env.E2E_BASE_URL);
const ownerTotpSecret = process.env.E2E_OWNER_TOTP_SECRET;

const emptyPage = { content: [], totalElements: 0, totalPages: 0, number: 0, size: 30 };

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

test("staff permissions require MFA before marketplace operations", async ({ page }) => {
  test.skip(!liveApiAvailable, "Requires the full marketplace stack");
  await page.goto("/login?next=/admin");
  await page.getByLabel("Email address").fill("admin@demo.marketsquare.local");
  await page.getByLabel("Password").fill("Demo@12345");
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await expect(
    page.getByRole("heading", { name: /Protect your staff account|Confirm it's you/ }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Marketplace admin" })).not.toBeVisible();
});

test("staff can enroll MFA and retain recovery codes before entering the control plane", async ({ page }) => {
  const initialSession = {
    userId: "c0000000-0000-4000-8000-000000000003",
    email: "owner@demo.marketsquare.local",
    role: "SUPER_ADMIN",
    permissions: [
      "admin:access",
      "platform:administrators:manage",
      "platform:audit:read",
      "platform:settings:manage",
    ],
    accessToken: "password-session",
    mfaEnabled: false,
    mfaVerified: false,
  };
  const steppedUpSession = {
    ...initialSession,
    accessToken: "stepped-up-session",
    mfaEnabled: true,
    mfaVerified: true,
  };

  await page.route("**/api/v1/auth/refresh", (route) => route.fulfill({ json: initialSession }));
  await page.route("**/api/v1/auth/mfa/enroll", (route) =>
    route.fulfill({
      json: {
        secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP",
        otpAuthUri:
          "otpauth://totp/MarketSquare%3Aowner%40demo.marketsquare.local?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=MarketSquare&algorithm=SHA1&digits=6&period=30",
      },
    }),
  );
  await page.route("**/api/v1/auth/mfa/enroll/verify", (route) =>
    route.fulfill({
      json: {
        session: steppedUpSession,
        recoveryCodes: ["2222", "2223", "2224", "2225", "2226", "2227", "2232", "2233", "2234", "2235"].map(
          (suffix) => `ABCD-EFGHIJKL${suffix}`,
        ),
      },
    }),
  );
  await page.route("**/api/v1/platform/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/platform/administrators")) {
      return route.fulfill({
        json: {
          ...emptyPage,
          totalElements: 1,
          totalPages: 1,
          content: [
            {
              id: initialSession.userId,
              email: initialSession.email,
              role: "SUPER_ADMIN",
              status: "ACTIVE",
              createdAt: "2026-08-24T10:00:00Z",
              updatedAt: "2026-08-24T10:00:00Z",
            },
          ],
        },
      });
    }
    return route.fulfill({ json: emptyPage });
  });

  await page.goto("/platform");
  await expect(page.getByRole("heading", { name: "Protect your staff account." })).toBeVisible();
  await page.getByRole("button", { name: "Set up authenticator" }).click();
  await expect(page.getByRole("img", { name: "MarketSquare authenticator setup code" })).toBeVisible();
  await expect(page.getByLabel("Authenticator setup key")).toContainText("JBSWY3DP");
  await page.getByLabel("Six-digit code").fill("123456");
  await page.getByRole("button", { name: "Verify and enable" }).click();
  await expect(page.getByRole("heading", { name: "Keep a secure way back in." })).toBeVisible();
  await expect(page.getByLabel("Recovery codes").locator("code")).toHaveCount(10);
  await page.getByLabel(/I saved these codes somewhere private/).check();
  await page.getByRole("button", { name: "Continue to privileged controls" }).click();
  await expect(page.getByRole("heading", { name: "Administrator accounts" })).toBeVisible();
  const accessibility = await new AxeBuilder({ page }).analyze();
  expect(
    accessibility.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? "")),
  ).toEqual([]);
});

test("super administrators can complete the staff invitation lifecycle", async ({ page }) => {
  test.skip(
    !liveApiAvailable || !ownerTotpSecret,
    "Requires the full marketplace stack and E2E_OWNER_TOTP_SECRET for the enrolled demo owner",
  );
  test.setTimeout(90_000);
  const email = `browser-control-${Date.now()}@demo.marketsquare.local`;

  await page.goto("/login?next=/platform");
  await page.getByLabel("Email address").fill("owner@demo.marketsquare.local");
  await page.getByLabel("Password").fill("Demo@12345");
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(page).toHaveURL(/\/platform$/);
  await page.getByLabel("Six-digit code").fill(totpCode(ownerTotpSecret!));
  await page.getByRole("button", { name: "Unlock controls" }).click();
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

function totpCode(secret: string): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const character of secret.replaceAll(" ", "").toUpperCase()) {
    bits += alphabet.indexOf(character).toString(2).padStart(5, "0");
  }
  const key = Buffer.alloc(Math.floor(bits.length / 8));
  for (let index = 0; index < key.length; index++) {
    key[index] = Number.parseInt(bits.slice(index * 8, index * 8 + 8), 2);
  }
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const digest = createHmac("sha1", key).update(counter).digest();
  const offset = digest.at(-1)! & 0x0f;
  const binary =
    ((digest[offset]! & 0x7f) << 24) |
    ((digest[offset + 1]! & 0xff) << 16) |
    ((digest[offset + 2]! & 0xff) << 8) |
    (digest[offset + 3]! & 0xff);
  return String(binary % 1_000_000).padStart(6, "0");
}
