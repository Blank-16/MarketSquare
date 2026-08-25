export type SupportCategory = "ORDER" | "PAYMENT" | "RETURN" | "ACCOUNT" | "PRODUCT" | "OTHER";
export type SupportStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED";

export interface SupportTicket {
  id: string;
  orderId: string | null;
  category: SupportCategory;
  status: SupportStatus;
  subject: string;
  message: string;
  adminResponse: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SupportTicketPayload {
  category: SupportCategory;
  orderId: string | null;
  subject: string;
  message: string;
}
