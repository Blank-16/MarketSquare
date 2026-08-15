export interface WishlistItem {
  productId: string;
  title: string;
  price: number;
  imageUrl: string | null;
  inStock: boolean;
  addedAt: string;
}
