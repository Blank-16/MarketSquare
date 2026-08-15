export interface Review {
  id: string;
  productId: string;
  rating: number;
  comment: string | null;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface ReviewPayload {
  productId: string;
  rating: number;
  comment: string;
}
