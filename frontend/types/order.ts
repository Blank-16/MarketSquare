export interface OrderItem {
  productId: string;
  variantId: string | null;
  sellerId: string;
  title: string;
  sku: string | null;
  unitPrice: number;
  quantity: number;
}

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED"
  | "RETURN_REQUESTED"
  | "RETURNED"
  | "REFUNDED";

export interface Order {
  id: string;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  currency: string;
  couponCode: string | null;
  items: OrderItem[];
  shippingMethod: "STANDARD" | "EXPRESS" | null;
  shippingName: string | null;
  shippingAddress: string | null;
  trackingNumber: string | null;
  deliveredAt: string | null;
  returnEligibleUntil: string | null;
  cancellable: boolean;
  returnable: boolean;
  fulfillmentOnHold: boolean;
  checkoutUrl: string | null;
  createdAt: string;
}

export interface CheckoutPayload {
  addressId: string;
  shippingMethod: "STANDARD" | "EXPRESS";
}
