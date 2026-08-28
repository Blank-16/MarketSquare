import { describe, expect, it } from "vitest";
import { buildInvitationActivationPath, formatAdminAuditAction } from "@/lib/administration";

describe("administration helpers", () => {
  it("keeps invitation secrets in a URL fragment", () => {
    const path = buildInvitationActivationPath("opaque/token+value");

    expect(path).toBe("/staff/invitations/accept#token=opaque%2Ftoken%2Bvalue");
    expect(path).not.toContain("?");
  });

  it("presents audit actions as operator-readable labels", () => {
    expect(formatAdminAuditAction("ADMIN_REACTIVATED")).toBe("Administrator reactivated");
  });
});
