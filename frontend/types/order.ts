export interface OrderItem {
  productId: string;
  sellerId: string;
  unitPrice: number;
  quantity: number;
}

export type OrderStatus = "PENDING" | "CONFIRMED" | "CANCELLED" | "DELIVERED";

export interface Order {
  id: string;
  status: OrderStatus;
  total: number;
  items: OrderItem[];
  checkoutUrl: string | null;
  createdAt: string;
}
