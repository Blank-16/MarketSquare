export interface CartLine {
  productId: string;
  variantId: string | null;
  sku: string | null;
  title: string;
  variantName: string;
  imageUrl: string | null;
  unitPrice: number;
  quantity: number;
}

export interface Cart {
  items: CartLine[];
  subtotal: number;
  discount: number;
  total: number;
  couponCode: string | null;
}
