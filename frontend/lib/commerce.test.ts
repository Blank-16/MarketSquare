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
