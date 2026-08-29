package com.marketplace.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.marketplace.auth.entity.Role;
import com.marketplace.auth.entity.User;
import com.marketplace.auth.mfa.MfaCredentialRepository;
import com.marketplace.auth.mfa.MfaCredentialState;
import com.marketplace.auth.repository.UserRepository;
import com.marketplace.auth.security.StaffAccessVerifier;
import com.marketplace.auth.security.StaffPermission;
import com.marketplace.common.security.JwtService;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class StaffAccessVerifierTest {

  @Mock private UserRepository userRepository;
  @Mock private MfaCredentialRepository mfaCredentialRepository;

  @Test
  void buyerAccessDoesNotAddADatabaseRead() {
    StaffAccessVerifier verifier = new StaffAccessVerifier(userRepository, mfaCredentialRepository);

    assertThat(
            verifier.isCurrent(
                new JwtService.AccessPrincipal(UUID.randomUUID(), "BUYER", Set.of(), 0)))
        .isTrue();
    verifyNoInteractions(userRepository, mfaCredentialRepository);
  }

  @Test
  void disabledStaffAccessFailsImmediately() {
    UUID userId = UUID.randomUUID();
    User user = new User("admin@example.com", "hash", Role.ADMIN);
    user.disable();
    when(userRepository.findById(userId)).thenReturn(Optional.of(user));
    StaffAccessVerifier verifier = new StaffAccessVerifier(userRepository, mfaCredentialRepository);
    Set<String> permissions =
        Role.ADMIN.permissions().stream()
            .map(StaffPermission::authority)
            .collect(Collectors.toUnmodifiableSet());

    assertThat(verifier.isCurrent(new JwtService.AccessPrincipal(userId, "ADMIN", permissions, 0)))
        .isFalse();
  }

  @Test
  void staleStaffPermissionsFailImmediately() {
    UUID userId = UUID.randomUUID();
    when(userRepository.findById(userId))
        .thenReturn(Optional.of(new User("admin@example.com", "hash", Role.ADMIN)));
    StaffAccessVerifier verifier = new StaffAccessVerifier(userRepository, mfaCredentialRepository);

    assertThat(
            verifier.isCurrent(
                new JwtService.AccessPrincipal(
                    userId, "ADMIN", Set.of(StaffPermission.ADMIN_ACCESS.authority()), 0)))
        .isFalse();
  }

  @Test
  void preDisableStaffAccessRemainsStaleAfterReactivation() {
    UUID userId = UUID.randomUUID();
    User user = new User("admin@example.com", "hash", Role.ADMIN);
    user.disable();
    user.reactivate();
    when(userRepository.findById(userId)).thenReturn(Optional.of(user));
    StaffAccessVerifier verifier = new StaffAccessVerifier(userRepository, mfaCredentialRepository);
    Set<String> permissions =
        Role.ADMIN.permissions().stream()
            .map(StaffPermission::authority)
            .collect(Collectors.toUnmodifiableSet());

    assertThat(verifier.isCurrent(new JwtService.AccessPrincipal(userId, "ADMIN", permissions, 0)))
        .isFalse();
  }

  @Test
  void steppedUpAccessFailsImmediatelyAfterCredentialRemoval() {
    UUID userId = UUID.randomUUID();
    when(userRepository.findById(userId))
        .thenReturn(Optional.of(new User("owner@example.com", "hash", Role.SUPER_ADMIN)));
    when(mfaCredentialRepository.existsByUserIdAndStatus(userId, MfaCredentialState.ENABLED))
        .thenReturn(false);
    StaffAccessVerifier verifier = new StaffAccessVerifier(userRepository, mfaCredentialRepository);
    Set<String> permissions =
        Role.SUPER_ADMIN.permissions().stream()
            .map(StaffPermission::authority)
            .collect(Collectors.toUnmodifiableSet());

    assertThat(
            verifier.isCurrent(
                new JwtService.AccessPrincipal(userId, "SUPER_ADMIN", permissions, 0, true)))
        .isFalse();
  }
}
