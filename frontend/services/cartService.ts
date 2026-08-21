import { api } from "@/lib/api";
import type { Cart } from "@/types/cart";

export const cartService = {
  getCart: () => api.get<Cart>("/cart"),
  addItem: (productId: string, variantId: string | null, quantity: number) =>
    api.post<Cart>("/cart/items", { productId, variantId, quantity }),
  removeItem: (lineId: string) => api.delete<Cart>(`/cart/items/${lineId}`),
  updateQuantity: (lineId: string, quantity: number) => api.put<Cart>(`/cart/items/${lineId}`, { quantity }),
  applyCoupon: (code: string) => api.post<Cart>("/cart/coupon", { code }),
  removeCoupon: () => api.delete<Cart>("/cart/coupon"),
};
