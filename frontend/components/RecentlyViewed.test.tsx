// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RecentlyViewed } from "@/components/RecentlyViewed";
import { recordRecentlyViewed } from "@/lib/recentlyViewed";
import type { Product } from "@/types/catalog";

const getById = vi.hoisted(() => vi.fn());
vi.mock("@/services/productService", () => ({ productService: { getById } }));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}));

const product = (id: string, title: string): Product =>
  ({
    id,
    title,
    brand: "Maker",
    price: 20,
    compareAtPrice: null,
    imageUrls: [],
    variants: [],
    available: true,
    maxOrderQuantity: null,
  }) as unknown as Product;

function renderRow() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <RecentlyViewed />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  getById.mockReset();
});
afterEach(cleanup);

describe("RecentlyViewed", () => {
  it("renders nothing for a new visitor", () => {
    const { container } = renderRow();
    expect(container).toBeEmptyDOMElement();
    expect(getById).not.toHaveBeenCalled();
  });

  it("shows viewed products and skips ones that no longer load", async () => {
    getById.mockImplementation(async (id: string) => {
      if (id === "gone") throw new Error("not found");
      return product(id, `Product ${id}`);
    });
    recordRecentlyViewed("gone");
    recordRecentlyViewed("a");
    renderRow();
    expect(await screen.findByRole("heading", { name: "Recently viewed" })).toBeInTheDocument();
    expect(await screen.findByText("Product a")).toBeInTheDocument();
    expect(screen.queryByText("Product gone")).toBeNull();
  });
});
