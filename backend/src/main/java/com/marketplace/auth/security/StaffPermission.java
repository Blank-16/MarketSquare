package com.marketplace.auth.security;

public enum StaffPermission {
  ADMIN_ACCESS("admin:access"),
  SELLERS_READ("admin:sellers:read"),
  SELLERS_MANAGE("admin:sellers:manage"),
  ORDERS_READ("admin:orders:read"),
  ORDERS_MANAGE("admin:orders:manage"),
  FRAUD_READ("admin:fraud:read"),
  FRAUD_MANAGE("admin:fraud:manage"),
  PROMOTIONS_READ("admin:promotions:read"),
  PROMOTIONS_MANAGE("admin:promotions:manage"),
  SUPPORT_READ("admin:support:read"),
  SUPPORT_MANAGE("admin:support:manage"),
  ADMINISTRATORS_MANAGE("platform:administrators:manage"),
  AUDIT_READ("platform:audit:read"),
  SETTINGS_MANAGE("platform:settings:manage");

  private final String authority;

  StaffPermission(String authority) {
    this.authority = authority;
  }

  public String authority() {
    return authority;
  }
}
