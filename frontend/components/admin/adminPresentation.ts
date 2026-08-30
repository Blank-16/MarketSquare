import { ApiError } from "@/types/api-error";

export function formatMoney(value: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value);
}

export function adminErrorMessage(error: Error): string {
  return error instanceof ApiError ? error.message : "The operation could not be completed.";
}
