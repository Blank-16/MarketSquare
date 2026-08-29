package com.marketplace.auth.security;

import com.marketplace.auth.entity.Role;
import com.marketplace.auth.mfa.MfaCredentialRepository;
import com.marketplace.auth.mfa.MfaCredentialState;
import com.marketplace.auth.repository.UserRepository;
import com.marketplace.common.security.AccessPrincipalVerifier;
import com.marketplace.common.security.JwtService;
import java.util.Set;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Component;

@Component
public class StaffAccessVerifier implements AccessPrincipalVerifier {

  private static final Logger log = LoggerFactory.getLogger(StaffAccessVerifier.class);

  private final UserRepository userRepository;
  private final MfaCredentialRepository mfaCredentialRepository;

  public StaffAccessVerifier(
      UserRepository userRepository, MfaCredentialRepository mfaCredentialRepository) {
    this.userRepository = userRepository;
    this.mfaCredentialRepository = mfaCredentialRepository;
  }

  @Override
  public boolean isCurrent(JwtService.AccessPrincipal principal) {
    if (!Role.ADMIN.name().equals(principal.role())
        && !Role.SUPER_ADMIN.name().equals(principal.role())) {
      return true;
    }
    try {
      return userRepository
          .findById(principal.userId())
          .filter(
              user ->
                  user.isEnabled()
                      && user.getRole().name().equals(principal.role())
                      && user.getAuthVersion() == principal.authVersion())
          .map(
              user -> {
                Set<String> currentPermissions =
                    user.getRole().permissions().stream()
                        .map(StaffPermission::authority)
                        .collect(Collectors.toUnmodifiableSet());
                boolean mfaCredentialCurrent =
                    !principal.mfaVerified()
                        || mfaCredentialRepository.existsByUserIdAndStatus(
                            principal.userId(), MfaCredentialState.ENABLED);
                return currentPermissions.equals(principal.permissions()) && mfaCredentialCurrent;
              })
          .orElse(false);
    } catch (DataAccessException ex) {
      log.warn("staff access verification failed closed for user {}", principal.userId(), ex);
      return false;
    }
  }
}
