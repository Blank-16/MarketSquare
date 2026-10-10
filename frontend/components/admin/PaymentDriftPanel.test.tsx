// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PaymentDriftPanel } from "@/components/admin/PaymentDriftPanel";
import { useAuthStore } from "@/hooks/useAuthStore";
import { expectNoAxeViolations } from "@/test/axe";
import { ApiError } from "@/types/api-error";
import type { PaymentDriftReport } from "@/types/reconciliation";

const drift = vi.hoisted(() => vi.fn());
vi.mock("@/services/reconciliationService", () => ({ reconciliationService: { drift } }));

const report: PaymentDriftReport = {
  total: 3,
  countsByType: { CAPTURED_ORDER_NOT_PROGRESSED: 2, SOMETHING_NEW: 1 },
  items: [
    {
      orderId: "11111111-2222-3333-4444-555555555555",
      paymentId: "p1",
      driftType: "CAPTURED_ORDER_NOT_PROGRESSED",
      orderStatus: "PENDING",
      paymentStatus: "CAPTURED",
      since: "2026-11-01T10:00:00Z",
    },
    {
      orderId: "aaaaaaaa-2222-3333-4444-555555555555",
      paymentId: null,
      driftType: "SOMETHING_NEW",
      orderStatus: "SHIPPED",
      paymentStatus: null,
      since: "2026-11-02T10:00:00Z",
    },
  ],
};

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PaymentDriftPanel />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  drift.mockReset();
  useAuthStore.setState({ permissions: ["admin:access", "admin:orders:read"] });
});
afterEach(cleanup);

describe("PaymentDriftPanel", () => {
  it("renders nothing without the orders read permission", () => {
    useAuthStore.setState({ permissions: ["admin:access"] });
    const { container } = renderPanel();
    expect(container).toBeEmptyDOMElement();
    expect(drift).not.toHaveBeenCalled();
  });

  it("says plainly when nothing disagrees", async () => {
    drift.mockResolvedValue({ total: 0, countsByType: {}, items: [] });
    renderPanel();
    expect(await screen.findByText(/No mismatches/)).toBeInTheDocument();
  });

  it("explains each mismatch type with its next step, and survives unknown types", async () => {
    drift.mockResolvedValue(report);
    const { container } = renderPanel();
    expect(await screen.findAllByText("Paid but not moved forward")).toHaveLength(2);
    expect(screen.getAllByText(/replay the payment outcome/)).toHaveLength(1);
    expect(screen.getAllByText("SOMETHING_NEW").length).toBeGreaterThan(0);
    expect(screen.getByText("#11111111")).toHaveAttribute("title", report.items[0]!.orderId);
    expect(screen.getByText(/Showing the oldest 2 of 3/)).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it("lists an open dispute with the evidence step", async () => {
    drift.mockResolvedValue({
      total: 1,
      countsByType: { DISPUTE_OPEN: 1 },
      items: [
        {
          orderId: "bbbbbbbb-2222-3333-4444-555555555555",
          paymentId: "p2",
          driftType: "DISPUTE_OPEN",
          orderStatus: "CONFIRMED",
          paymentStatus: "CAPTURED",
          since: "2026-12-01T10:00:00Z",
        },
      ],
    });
    renderPanel();
    expect(await screen.findAllByText("Open card dispute")).toHaveLength(2);
    expect(screen.getByText(/Submit evidence in Stripe/)).toBeInTheDocument();
  });

  it("shows the server message on failure and can check again", async () => {
    drift.mockRejectedValueOnce(
      new ApiError(403, { code: "FORBIDDEN", message: "Not allowed", details: [] }),
    );
    renderPanel();
    expect(await screen.findByRole("alert")).toHaveTextContent("Not allowed");
    drift.mockResolvedValue({ total: 0, countsByType: {}, items: [] });
    await userEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(await screen.findByText(/No mismatches/)).toBeInTheDocument();
  });
});
