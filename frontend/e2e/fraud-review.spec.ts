import { expect, test, type Page } from "@playwright/test";

const pendingReviewId = "f0000000-0000-4000-8000-000000000001";
const retryReviewId = "f0000000-0000-4000-8000-000000000002";

const emptyPage = { content: [], totalElements: 0, totalPages: 0, number: 0, size: 30 };

const pendingReview = {
  id: pendingReviewId,
  orderId: "e0000000-0000-4000-8000-000000000001",
  orderStatus: "CONFIRMED",
  status: "PENDING",
  riskScore: 75,
  policyVersion: "rules-v1",
  signals: [
    { code: "HIGH_ORDER_VALUE", points: 55, evidence: "Order total is at least 500.00" },
    { code: "EXPRESS_SHIPPING", points: 20, evidence: "Express shipping was selected" },
  ],
  orderTotal: 729.99,
  currency: "USD",
  shippingMethod: "EXPRESS",
  buyerEmail: "review-buyer@example.com",
  orderCreatedAt: "2026-08-24T09:30:00Z",
  reviewedBy: null,
  decisionReason: null,
  reviewedAt: null,
  createdAt: "2026-08-24T09:31:00Z",
};

const refundRetry = {
  ...pendingReview,
  id: retryReviewId,
  orderId: "e0000000-0000-4000-8000-000000000002",
  orderStatus: "CANCELLED",
  status: "REJECTED",
  buyerEmail: "refund-buyer@example.com",
  decisionReason: "Shipping and account signals could not be verified",
  reviewedBy: "c0000000-0000-4000-8000-000000000003",
  reviewedAt: "2026-08-24T10:00:00Z",
};

test("fraud reviewers can decide held orders and retry interrupted refunds", async ({ page }) => {
  const decisions: Array<{ reviewId: string; reason: string }> = [];
  let pendingVisible = true;
  let retryVisible = true;

  await mockStaffSession(page);
  await page.route("**/api/v1/admin/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() === "POST" && path.endsWith(`/${pendingReviewId}/reject`)) {
      decisions.push({ reviewId: pendingReviewId, reason: request.postDataJSON().reason });
      pendingVisible = false;
      return route.fulfill({ status: 204, body: "" });
    }
    if (request.method() === "POST" && path.endsWith(`/${retryReviewId}/reject`)) {
      decisions.push({ reviewId: retryReviewId, reason: request.postDataJSON().reason });
      retryVisible = false;
      return route.fulfill({ status: 204, body: "" });
    }
    if (path.endsWith("/fraud-reviews/refund-retries")) {
      return route.fulfill({
        json: retryVisible ? pageOf(refundRetry) : emptyPage,
      });
    }
    if (path.endsWith("/fraud-reviews")) {
      return route.fulfill({
        json: pendingVisible ? pageOf(pendingReview) : emptyPage,
      });
    }
    if (path.endsWith("/promotions")) {
      return route.fulfill({ json: [] });
    }
    return route.fulfill({ json: emptyPage });
  });

  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Fraud review queue" })).toBeVisible();
  await expect(page.getByText("1 pending · 1 refund retries")).toBeVisible();
  await expect(page.getByText("Policy score 75/100")).toBeVisible();
  await expect(page.getByText("High order value")).toBeVisible();
  await expect(page.getByText("Express fulfillment")).toBeVisible();
  await expect(page.getByText("Refund needs another provider attempt")).toBeVisible();

  await page.getByLabel("Decision reason").fill("Signals do not match the verified buyer profile");
  await page.getByRole("button", { name: "Reject and refund" }).click();
  await expect(page.getByText(/This cancels the order, releases inventory/)).toBeVisible();
  await page.getByRole("button", { name: "Confirm rejection and refund" }).click();
  await expect
    .poll(() => decisions)
    .toContainEqual({
      reviewId: pendingReviewId,
      reason: "Signals do not match the verified buyer profile",
    });
  await expect(page.getByText("Policy score 75/100")).not.toBeVisible();

  await page.getByRole("button", { name: "Retry full refund" }).click();
  await expect
    .poll(() => decisions)
    .toContainEqual({
      reviewId: retryReviewId,
      reason: "Shipping and account signals could not be verified",
    });
  await expect(page.getByText("Refund needs another provider attempt")).not.toBeVisible();
  await expect(page.getByText("No paid orders are waiting for manual review.")).toBeVisible();
});

async function mockStaffSession(page: Page) {
  await page.route("**/api/v1/auth/refresh", (route) =>
    route.fulfill({
      json: {
        userId: "c0000000-0000-4000-8000-000000000003",
        email: "admin@demo.marketsquare.local",
        role: "ADMIN",
        permissions: [
          "admin:access",
          "admin:sellers:read",
          "admin:sellers:manage",
          "admin:orders:read",
          "admin:orders:manage",
          "admin:fraud:read",
          "admin:fraud:manage",
          "admin:promotions:read",
          "admin:promotions:manage",
          "admin:support:read",
          "admin:support:manage",
        ],
        accessToken: "stepped-up-staff-session",
        mfaEnabled: true,
        mfaVerified: true,
      },
    }),
  );
}

function pageOf(review: typeof pendingReview | typeof refundRetry) {
  return { ...emptyPage, content: [review], totalElements: 1, totalPages: 1 };
}
