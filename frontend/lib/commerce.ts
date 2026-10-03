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

export const MAX_LINE_QUANTITY = 99;
export const LOW_STOCK_THRESHOLD = 5;

const currencyFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatMoney(value: number): string {
  return currencyFormatter.format(value);
}

function positiveOrUndefined(value: number | null | undefined): number | undefined {
  return typeof value === "number" && value > 0 ? value : undefined;
}

/** Highest quantity a buyer may request for a line given its stock and seller purchase limit hints. */
export function cartLineMaxQuantity(line: CartLine): number {
  const stock = positiveOrUndefined(line.stockQuantity);
  const limit = positiveOrUndefined(line.maxOrderQuantity);
  return Math.max(1, Math.min(stock ?? MAX_LINE_QUANTITY, limit ?? MAX_LINE_QUANTITY, MAX_LINE_QUANTITY));
}

export type CartLineNotice = { kind: "limit" | "stock"; message: string };

/** Explains why a line cannot grow any further, or undefined when it can. */
export function cartLineNotice(line: CartLine): CartLineNotice | undefined {
  const max = cartLineMaxQuantity(line);
  if (line.quantity < max) return undefined;
  const limit = positiveOrUndefined(line.maxOrderQuantity);
  const stock = positiveOrUndefined(line.stockQuantity);
  if (limit !== undefined && limit <= (stock ?? Number.POSITIVE_INFINITY)) {
    return { kind: "limit", message: `The seller limits this item to ${limit} per order.` };
  }
  if (stock !== undefined) {
    return { kind: "stock", message: `Only ${stock} in stock, so you have all that is available.` };
  }
  return undefined;
}

function recalculate(cart: Cart, items: CartLine[]): Cart {
  const subtotal = items.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  const discount = Math.min(cart.discount, subtotal);
  return { ...cart, items, subtotal, discount, total: subtotal - discount };
}

/** Pure optimistic projection of a quantity change; the server response replaces it. */
export function withLineQuantity(cart: Cart, lineId: string, quantity: number): Cart {
  return recalculate(
    cart,
    cart.items.map((line) => (cartLineId(line) === lineId ? { ...line, quantity } : line)),
  );
}

export function withoutLine(cart: Cart, lineId: string): Cart {
  return recalculate(
    cart,
    cart.items.filter((line) => cartLineId(line) !== lineId),
  );
}
