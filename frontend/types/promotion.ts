export interface Promotion {
  id: string;
  code: string;
  name: string;
  type: "PERCENT" | "FIXED";
  value: number;
  minimumSubtotal: number;
  startsAt: string;
  endsAt: string;
  active: boolean;
}

export type PromotionPayload = Omit<Promotion, "id">;
