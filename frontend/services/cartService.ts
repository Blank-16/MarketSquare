import { api } from "@/lib/api";
import type { Cart } from "@/types/cart";

export const cartService = {
  getCart: () => api.get<Cart>("/cart"),
  addItem: (productId: string, quantity: number) => api.post<Cart>("/cart/items", { productId, quantity }),
  removeItem: (productId: string) => api.delete<Cart>(`/cart/items/${productId}`),
};
