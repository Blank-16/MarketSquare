import { describe, expect, it } from "vitest";
import { hasStaffPermission, staffPermissions } from "@/lib/authorization";

describe("staff authorization", () => {
  it("grants access only when the required permission is present", () => {
    expect(hasStaffPermission([staffPermissions.adminAccess], staffPermissions.adminAccess)).toBe(true);
    expect(hasStaffPermission([], staffPermissions.adminAccess)).toBe(false);
  });

  it("keeps platform administration separate from marketplace operations", () => {
    const operationalPermissions = [
      staffPermissions.adminAccess,
      staffPermissions.sellersManage,
      staffPermissions.ordersManage,
    ];

    expect(hasStaffPermission(operationalPermissions, staffPermissions.administratorsManage)).toBe(false);
  });
});
