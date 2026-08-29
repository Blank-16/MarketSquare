package com.marketplace.common.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.marketplace.common.exception.InvalidTokenException;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class JwtServiceTest {

  private static final Instant NOW = Instant.parse("2026-08-24T10:00:00Z");

  private JwtService jwtService;

  @BeforeEach
  void setUp() {
    jwtService =
        new JwtService(
            "test-secret-that-is-at-least-thirty-two-bytes-long",
            15,
            7,
            10,
            Clock.fixed(NOW, ZoneOffset.UTC));
  }

  @Test
  void parsesAccessTokenOnceIntoAnAuthenticatedPrincipal() {
    UUID userId = UUID.randomUUID();

    JwtService.AccessPrincipal principal =
        jwtService.parseAccessToken(
            jwtService.generateAccessToken(userId, "ADMIN", Set.of("admin:access"), 3));

    assertThat(principal.userId()).isEqualTo(userId);
    assertThat(principal.role()).isEqualTo("ADMIN");
    assertThat(principal.permissions()).containsExactly("admin:access");
    assertThat(principal.authVersion()).isEqualTo(3);
    assertThat(principal.mfaVerified()).isFalse();
  }

  @Test
  void marksRecentMfaVerificationAsCurrent() {
    UUID userId = UUID.randomUUID();

    String token =
        jwtService.generateAccessToken(
            userId, "SUPER_ADMIN", Set.of("administrators:manage"), 0, NOW.minusSeconds(60));

    assertThat(jwtService.parseAccessToken(token).mfaVerified()).isTrue();
  }

  @Test
  void doesNotGrantStepUpForStaleMfaVerification() {
    String token =
        jwtService.generateAccessToken(
            UUID.randomUUID(), "ADMIN", Set.of("admin:access"), 0, NOW.minusSeconds(601));

    assertThat(jwtService.parseAccessToken(token).mfaVerified()).isFalse();
  }

  @Test
  void rejectsUnsupportedRolesBeforeIssuingAccessToken() {
    assertThatThrownBy(
            () ->
                jwtService.generateAccessToken(
                    UUID.randomUUID(), "UNKNOWN", Set.of("admin:access"), 0))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void rejectsMalformedPermissionsBeforeIssuingAccessToken() {
    assertThatThrownBy(
            () ->
                jwtService.generateAccessToken(
                    UUID.randomUUID(), "ADMIN", Set.of("INVALID AUTHORITY"), 0))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void rejectsRefreshTokenAsAccessCredential() {
    String refreshToken = jwtService.generateRefreshToken(UUID.randomUUID());

    assertThatThrownBy(() -> jwtService.parseAccessToken(refreshToken))
        .isInstanceOf(InvalidTokenException.class);
  }

  @Test
  void rejectsMalformedCredential() {
    assertThatThrownBy(() -> jwtService.parseAccessToken("not-a-token"))
        .isInstanceOf(InvalidTokenException.class);
  }
}
