package com.marketplace.auth.service;

import com.marketplace.auth.dto.AuthResponse;
import com.marketplace.auth.entity.User;
import com.marketplace.auth.security.StaffPermission;
import com.marketplace.common.security.JwtService;
import java.time.Instant;
import org.springframework.stereotype.Component;

/** Centralizes access-token claims and the public authenticated-session response contract. */
@Component
public class AuthenticatedSessionFactory {

  private final JwtService jwtService;

  public AuthenticatedSessionFactory(JwtService jwtService) {
    this.jwtService = jwtService;
  }

  public AuthResponse create(User user, boolean mfaEnabled, Instant mfaVerifiedAt) {
    var permissions =
        user.getRole().permissions().stream().map(StaffPermission::authority).sorted().toList();
    String accessToken =
        mfaVerifiedAt == null
            ? jwtService.generateAccessToken(
                user.getId(), user.getRole().name(), permissions, user.getAuthVersion())
            : jwtService.generateAccessToken(
                user.getId(),
                user.getRole().name(),
                permissions,
                user.getAuthVersion(),
                mfaVerifiedAt);
    return new AuthResponse(
        user.getId(),
        user.getUsername(),
        user.getRole().name(),
        permissions,
        accessToken,
        mfaEnabled,
        mfaVerifiedAt != null);
  }
}
