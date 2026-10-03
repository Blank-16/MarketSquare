export interface CartLine {
  productId: string;
  variantId: string | null;
  sku: string | null;
  title: string;
  variantName: string;
  imageUrl: string | null;
  unitPrice: number;
  quantity: number;
  /** Snapshot taken when the line was last written; a hint only, the server revalidates. */
  stockQuantity?: number | null;
  maxOrderQuantity?: number | null;
}

export interface Cart {
  items: CartLine[];
  subtotal: number;
  discount: number;
  total: number;
  couponCode: string | null;
}
