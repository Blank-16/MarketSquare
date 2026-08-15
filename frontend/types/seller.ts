export interface Seller {
  id: string;
  storeName: string;
  status: "PENDING" | "APPROVED" | "SUSPENDED";
  averageRating: number;
  totalOrders: number;
}
