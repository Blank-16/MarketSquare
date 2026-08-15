export interface CartLine {
  productId: string;
  title: string;
  unitPrice: number;
  quantity: number;
}

export interface Cart {
  items: CartLine[];
  total: number;
}
