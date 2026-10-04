// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CartPage from "@/app/cart/page";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useToastStore } from "@/hooks/useToast";
import { ApiError } from "@/types/api-error";
import type { Cart } from "@/types/cart";

const baseCart: Cart = {
  items: [
    {
      productId: "p1",
      variantId: "v1",
      sku: "SKU-1",
      title: "Ceramic Lamp",
      variantName: "Standard",
      imageUrl: null,
      unitPrice: 20,
      quantity: 1,
      stockQuantity: 3,
      maxOrderQuantity: null,
    },
  ],
  subtotal: 20,
  discount: 0,
  total: 20,
  couponCode: null,
};

const service = vi.hoisted(() => ({
  getCart: vi.fn(),
  updateQuantity: vi.fn(),
  removeItem: vi.fn(),
  applyCoupon: vi.fn(),
  removeCoupon: vi.fn(),
}));
vi.mock("@/services/cartService", () => ({ cartService: service }));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}));

function renderCart() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } });
  return render(
    <QueryClientProvider client={client}>
      <CartPage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  useAuthStore.setState({ email: "buyer@example.com" });
  useToastStore.getState().clearToasts();
  service.getCart.mockResolvedValue(baseCart);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("CartPage", () => {
  it("updates the quantity optimistically before the server responds", async () => {
    let resolve: (cart: Cart) => void = () => undefined;
    service.updateQuantity.mockReturnValue(new Promise<Cart>((r) => (resolve = r)));
    renderCart();
    const group = await screen.findByRole("group", { name: "Quantity" });
    await userEvent.click(within(group).getByRole("button", { name: "Increase quantity" }));

    expect(within(screen.getByRole("group", { name: "Quantity" })).getByRole("status")).toHaveTextContent(
      "2",
    );
    expect(screen.getAllByText("$40.00").length).toBeGreaterThan(0);

    resolve({ ...baseCart, items: [{ ...baseCart.items[0]!, quantity: 2 }], subtotal: 40, total: 40 });
    expect(await screen.findByText("Quantity of Ceramic Lamp is now 2.")).toBeInTheDocument();
  });

  it("rolls back and shows an inline warning when the server rejects", async () => {
    service.updateQuantity.mockRejectedValue(
      new ApiError(409, { code: "INSUFFICIENT_STOCK", message: "Only 1 units are available", details: [] }),
    );
    renderCart();
    const group = await screen.findByRole("group", { name: "Quantity" });
    await userEvent.click(within(group).getByRole("button", { name: "Increase quantity" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Only 1 units are available");
    await waitFor(() =>
      expect(within(screen.getByRole("group", { name: "Quantity" })).getByRole("status")).toHaveTextContent(
        "1",
      ),
    );
  });

  it("caps the stepper at the stock hint", async () => {
    service.getCart.mockResolvedValue({ ...baseCart, items: [{ ...baseCart.items[0]!, quantity: 3 }] });
    renderCart();
    const group = await screen.findByRole("group", { name: "Quantity" });
    expect(within(group).getByRole("button", { name: "Increase quantity" })).toBeDisabled();
    expect(screen.getByText(/Only 3 in stock/)).toBeInTheDocument();
  });
});
