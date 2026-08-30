import type { StaffPermission } from "@/types/auth";

export const staffPermissions = {
  adminAccess: "admin:access",
  sellersRead: "admin:sellers:read",
  sellersManage: "admin:sellers:manage",
  ordersRead: "admin:orders:read",
  ordersManage: "admin:orders:manage",
  fraudRead: "admin:fraud:read",
  fraudManage: "admin:fraud:manage",
  promotionsRead: "admin:promotions:read",
  promotionsManage: "admin:promotions:manage",
  supportRead: "admin:support:read",
  supportManage: "admin:support:manage",
  administratorsManage: "platform:administrators:manage",
  auditRead: "platform:audit:read",
  settingsManage: "platform:settings:manage",
} as const satisfies Record<string, StaffPermission>;

export function hasStaffPermission(
  permissions: readonly StaffPermission[],
  permission: StaffPermission,
): boolean {
  return permissions.includes(permission);
}
