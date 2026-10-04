// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SearchBox } from "@/components/SearchBox";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/services/productService", () => ({
  productService: {
    search: vi.fn(async () => ({
      content: [{ id: "p1", title: "Ceramic Lamp", price: 80 }],
      totalElements: 1,
      totalPages: 1,
      number: 0,
      size: 5,
    })),
  },
}));

function renderBox() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SearchBox />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  push.mockClear();
  window.localStorage.clear();
});
afterEach(cleanup);

describe("SearchBox", () => {
  it("submits the typed query", async () => {
    renderBox();
    await userEvent.type(screen.getByRole("combobox", { name: "Search products" }), "lamp{Enter}");
    expect(push).toHaveBeenCalledWith("/?q=lamp");
  });

  it("offers product suggestions navigable by keyboard", async () => {
    renderBox();
    const input = screen.getByRole("combobox", { name: "Search products" });
    await userEvent.type(input, "lamp");
    expect(await screen.findByRole("option", { name: /Ceramic Lamp/ })).toBeInTheDocument();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(push).toHaveBeenCalledWith("/products/p1");
  });

  it("remembers recent searches and shows them on focus", async () => {
    const { unmount } = renderBox();
    await userEvent.type(screen.getByRole("combobox", { name: "Search products" }), "kit{Enter}");
    unmount();
    renderBox();
    await userEvent.click(screen.getByRole("combobox", { name: "Search products" }));
    expect(await screen.findByRole("option", { name: "kit" })).toBeInTheDocument();
  });

  it("closes on Escape", async () => {
    renderBox();
    const input = screen.getByRole("combobox", { name: "Search products" });
    await userEvent.type(input, "lamp");
    await userEvent.keyboard("{Escape}");
    expect(input).toHaveAttribute("aria-expanded", "false");
  });
});
