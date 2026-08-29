import { describe, expect, it } from "vitest";
import {
  isCompleteRecoveryCode,
  normalizeRecoveryCode,
  normalizeTotp,
  recoveryCodeDocument,
} from "@/lib/mfa";

describe("MFA input helpers", () => {
  it("keeps exactly six numeric TOTP characters", () => {
    expect(normalizeTotp("12a 34-567")).toBe("123456");
  });

  it("normalizes recovery codes without accepting ambiguous characters", () => {
    expect(normalizeRecoveryCode("abcd-efgh-ijkl-2345!1")).toBe("ABCD-EFGH-IJKL-2345");
    expect(isCompleteRecoveryCode("ABCD-EFGH-IJKL-2345")).toBe(true);
    expect(isCompleteRecoveryCode("ABCD-EFGH")).toBe(false);
  });

  it("builds a plain-text recovery document without hidden data", () => {
    const document = recoveryCodeDocument(["ABCD-EFGH", "IJKL-MNOP"]);

    expect(document).toContain("MarketSquare staff recovery codes");
    expect(document).toContain("ABCD-EFGH\nIJKL-MNOP");
  });
});
