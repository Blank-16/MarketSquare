export function normalizeTotp(value: string): string {
  return value.replace(/\D/g, "").slice(0, 6);
}

export function normalizeRecoveryCode(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z2-7-]/g, "")
    .slice(0, 19);
}

export function isCompleteRecoveryCode(value: string): boolean {
  return value.replaceAll("-", "").length === 16;
}

export function recoveryCodeDocument(codes: string[]): string {
  return [
    "MarketSquare staff recovery codes",
    "Each code can be used once. Store this file securely.",
    "",
    ...codes,
    "",
  ].join("\n");
}
