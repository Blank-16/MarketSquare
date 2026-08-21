import type { Cart, CartLine } from "@/types/cart";
import type { CheckoutPayload } from "@/types/order";

export function cartLineId(line: CartLine): string {
  return line.variantId ?? line.productId;
}

export function cartItemCount(cart: Cart | undefined): number {
  return cart?.items.reduce((total, line) => total + line.quantity, 0) ?? 0;
}

export function estimatedShippingFee(cartTotal: number, method: CheckoutPayload["shippingMethod"]): number {
  if (method === "EXPRESS") return 14.99;
  return cartTotal >= 50 ? 0 : 5.99;
}
