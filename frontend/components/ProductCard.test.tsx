// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProductCard } from "@/components/ProductCard";
import { useAuthStore } from "@/hooks/useAuthStore";
import type { Product } from "@/types/catalog";

const getById = vi.hoisted(() => vi.fn());
vi.mock("@/services/productService", () => ({ productService: { getById } }));
vi.mock("@/hooks/useWishlist", () => ({
  useWishlist: () => ({ isWishlisted: () => false, toggle: vi.fn() }),
}));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}));

const product = {
  id: "p1",
  title: "Ceramic Lamp",
  brand: "Solenne",
  price: 80,
  compareAtPrice: 100,
  imageUrls: [],
  available: true,
  maxOrderQuantity: 2,
  variants: [{ id: "v1", available: true, stockQuantity: 3 }],
} as unknown as Product;

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ProductCard product={product} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  useAuthStore.setState({ email: null });
  getById.mockReset();
  getById.mockResolvedValue(product);
});
afterEach(cleanup);

describe("ProductCard", () => {
  it("shows price, discount and the status line as plain text", () => {
    renderCard();
    expect(screen.getByText("$80.00")).toBeInTheDocument();
    expect(screen.getByText("20% off")).toBeInTheDocument();
    expect(screen.getByText("Only 3 left")).toBeInTheDocument();
    expect(screen.getByText(/limit 2 per order/)).toBeInTheDocument();
  });

  it("prefetches the product once when the pointer enters, then reuses the cache", async () => {
    renderCard();
    const card = screen.getByRole("article");
    fireEvent.pointerEnter(card);
    fireEvent.pointerEnter(card);
    await vi.waitFor(() => expect(getById).toHaveBeenCalledTimes(1));
    expect(getById).toHaveBeenCalledWith("p1");
  });
});
