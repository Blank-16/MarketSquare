import { api } from "@/lib/api";
import type { WishlistItem } from "@/types/wishlist";

export const wishlistService = {
  list: () => api.get<WishlistItem[]>("/wishlist"),
  add: (productId: string) => api.post<WishlistItem[]>(`/wishlist/${productId}`),
  remove: (productId: string) => api.delete<WishlistItem[]>(`/wishlist/${productId}`),
};
