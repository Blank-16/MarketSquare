package com.marketplace.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.marketplace.auth.entity.Role;
import com.marketplace.auth.security.StaffPermission;
import org.junit.jupiter.api.Test;

class RoleTest {

  @Test
  void adminRetainsExistingOperationalPermissions() {
    assertThat(Role.ADMIN.permissions())
        .contains(
            StaffPermission.ADMIN_ACCESS,
            StaffPermission.SELLERS_MANAGE,
            StaffPermission.ORDERS_MANAGE,
            StaffPermission.FRAUD_READ,
            StaffPermission.FRAUD_MANAGE,
            StaffPermission.PROMOTIONS_MANAGE,
            StaffPermission.SUPPORT_MANAGE)
        .doesNotContain(StaffPermission.ADMINISTRATORS_MANAGE);
  }

  @Test
  void superAdminOwnsEveryStaffPermission() {
    assertThat(Role.SUPER_ADMIN.permissions()).containsExactlyInAnyOrder(StaffPermission.values());
  }

  @Test
  void onlyBuyerAndSellerCanSelfRegister() {
    assertThat(Role.BUYER.isSelfServiceRegistrationAllowed()).isTrue();
    assertThat(Role.SELLER.isSelfServiceRegistrationAllowed()).isTrue();
    assertThat(Role.ADMIN.isSelfServiceRegistrationAllowed()).isFalse();
    assertThat(Role.SUPER_ADMIN.isSelfServiceRegistrationAllowed()).isFalse();
  }
}
