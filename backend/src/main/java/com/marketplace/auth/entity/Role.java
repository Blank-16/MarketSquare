package com.marketplace.auth.entity;

import com.marketplace.auth.security.StaffPermission;
import java.util.EnumSet;
import java.util.Set;

public enum Role {
  BUYER(true, Set.of()),
  SELLER(true, Set.of()),
  ADMIN(
      false,
      EnumSet.of(
          StaffPermission.ADMIN_ACCESS,
          StaffPermission.SELLERS_READ,
          StaffPermission.SELLERS_MANAGE,
          StaffPermission.ORDERS_READ,
          StaffPermission.ORDERS_MANAGE,
          StaffPermission.FRAUD_READ,
          StaffPermission.FRAUD_MANAGE,
          StaffPermission.PROMOTIONS_READ,
          StaffPermission.PROMOTIONS_MANAGE,
          StaffPermission.SUPPORT_READ,
          StaffPermission.SUPPORT_MANAGE)),
  SUPER_ADMIN(false, EnumSet.allOf(StaffPermission.class));

  private final boolean selfServiceRegistrationAllowed;
  private final Set<StaffPermission> permissions;

  Role(boolean selfServiceRegistrationAllowed, Set<StaffPermission> permissions) {
    this.selfServiceRegistrationAllowed = selfServiceRegistrationAllowed;
    this.permissions = Set.copyOf(permissions);
  }

  public boolean isSelfServiceRegistrationAllowed() {
    return selfServiceRegistrationAllowed;
  }

  public Set<StaffPermission> permissions() {
    return permissions;
  }
}
