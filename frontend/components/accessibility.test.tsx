// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, it, vi } from "vitest";
import { ProductCard } from "@/components/ProductCard";
import { SearchBox } from "@/components/SearchBox";
import { ToastContainer } from "@/components/ToastContainer";
import { AccordionSection } from "@/components/ui/Accordion";
import { FormField as Field } from "@/components/ui/Field";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { useAuthStore } from "@/hooks/useAuthStore";
import { toast, useToastStore } from "@/hooks/useToast";
import { expectNoAxeViolations } from "@/test/axe";
import { expect } from "vitest";
import type { Product } from "@/types/catalog";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}));
vi.mock("@/hooks/useWishlist", () => ({
  useWishlist: () => ({ isWishlisted: () => false, toggle: vi.fn() }),
}));
vi.mock("@/services/productService", () => ({
  productService: {
    getById: vi.fn(),
    suggest: vi.fn(async () => [{ id: "p1", title: "Ceramic Lamp", price: 80, imageUrl: null }]),
  },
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

function withClient(children: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  useAuthStore.setState({ email: null });
  useToastStore.getState().clearToasts();
  window.localStorage.clear();
});
afterEach(cleanup);

describe("accessibility (axe, structure and names)", () => {
  it("product card, signed out and signed in", async () => {
    const { container, rerender } = render(withClient(<ProductCard product={product} />));
    await expectNoAxeViolations(container);
    useAuthStore.setState({ email: "buyer@example.com" });
    rerender(withClient(<ProductCard product={product} />));
    await expectNoAxeViolations(container);
  });

  it("search combobox with its suggestion list open", async () => {
    const { container } = render(withClient(<SearchBox />));
    await userEvent.type(screen.getByRole("combobox", { name: "Search products" }), "lamp");
    await screen.findByRole("option", { name: /Ceramic Lamp/ });
    await expectNoAxeViolations(container);
  });

  it("accordion, open and closed", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <AccordionSection id="details" title="Description" open={open} onToggle={() => setOpen((v) => !v)}>
          <p>Hand finished.</p>
        </AccordionSection>
      );
    }
    const { container } = render(<Harness />);
    await expectNoAxeViolations(container);
    await userEvent.click(screen.getByRole("button", { name: /Description/ }));
    await expectNoAxeViolations(container);
  });

  it("quantity stepper and labelled form field", async () => {
    const { container } = render(
      <>
        <QuantityStepper value={1} max={3} onChange={() => undefined} />
        <Field label="Email address" htmlFor="email" hint="We never share it.">
          <input id="email" type="email" />
        </Field>
      </>,
    );
    await expectNoAxeViolations(container);
  });

  it("toasts of every type", async () => {
    const { container } = render(<ToastContainer />);
    toast.error("Could not save", "Error");
    toast.warning("Only 1 left", "Inventory Notice");
    toast.success("Added to cart");
    toast.info("Item removed");
    await screen.findByText("Item removed");
    await expectNoAxeViolations(container);
  });

  it("the helper itself fails on inaccessible markup", async () => {
    const { container } = render(
      <div>
        <button type="button" />
        <input type="text" />
      </div>,
    );
    await expect(expectNoAxeViolations(container)).rejects.toThrow();
  });
});
