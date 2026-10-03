import { describe, expect, it } from "vitest";
import { cartItemCount, cartLineId, estimatedShippingFee } from "@/lib/commerce";
import type { Cart, CartLine } from "@/types/cart";

const line: CartLine = {
  productId: "product-1",
  variantId: "variant-1",
  sku: "SKU-1",
  title: "Product",
  variantName: "Standard",
  imageUrl: null,
  unitPrice: 20,
  quantity: 2,
};

describe("commerce helpers", () => {
  it("uses the SKU id as the cart line identity", () => {
    expect(cartLineId(line)).toBe("variant-1");
    expect(cartLineId({ ...line, variantId: null })).toBe("product-1");
  });

  it("counts units rather than distinct cart lines", () => {
    const cart: Cart = {
      items: [line, { ...line, variantId: "variant-2", quantity: 3 }],
      subtotal: 100,
      discount: 0,
      total: 100,
      couponCode: null,
    };
    expect(cartItemCount(cart)).toBe(5);
  });

  it("matches backend shipping thresholds", () => {
    expect(estimatedShippingFee(49.99, "STANDARD")).toBe(5.99);
    expect(estimatedShippingFee(50, "STANDARD")).toBe(0);
    expect(estimatedShippingFee(500, "EXPRESS")).toBe(14.99);
  });
});

import {
  LOW_STOCK_THRESHOLD,
  cartLineMaxQuantity,
  cartLineNotice,
  formatMoney,
  withLineQuantity,
  withoutLine,
} from "@/lib/commerce";

describe("money and quantity limits", () => {
  const stocked: CartLine = { ...line, stockQuantity: 4, maxOrderQuantity: null };

  it("formats USD", () => {
    expect(formatMoney(1234.5)).toBe("$1,234.50");
  });

  it("clamps to the lower of stock and seller limit", () => {
    expect(cartLineMaxQuantity(stocked)).toBe(4);
    expect(cartLineMaxQuantity({ ...stocked, maxOrderQuantity: 2 })).toBe(2);
    expect(cartLineMaxQuantity({ ...stocked, stockQuantity: 0 })).toBe(99);
    expect(cartLineMaxQuantity(line)).toBe(99);
  });

  it("explains why a line is capped", () => {
    expect(cartLineNotice({ ...stocked, quantity: 2 })).toBeUndefined();
    expect(cartLineNotice({ ...stocked, quantity: 4 })?.kind).toBe("stock");
    expect(cartLineNotice({ ...stocked, maxOrderQuantity: 2, quantity: 2 })?.kind).toBe("limit");
  });

  it("exposes the low stock threshold", () => {
    expect(LOW_STOCK_THRESHOLD).toBe(5);
  });

  it("projects quantity changes and removals without mutating the cart", () => {
    const cart: Cart = {
      items: [line, { ...line, variantId: "variant-2", unitPrice: 10, quantity: 1 }],
      subtotal: 50,
      discount: 5,
      total: 45,
      couponCode: "WELCOME10",
    };
    const updated = withLineQuantity(cart, "variant-1", 3);
    expect(updated.subtotal).toBe(70);
    expect(updated.total).toBe(65);
    expect(cart.items[0]!.quantity).toBe(2);
    const removed = withoutLine(cart, "variant-1");
    expect(removed.items).toHaveLength(1);
    expect(removed.subtotal).toBe(10);
    expect(removed.discount).toBe(5);
    expect(withoutLine(removed, "variant-2").total).toBe(0);
  });
});
