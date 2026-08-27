package com.marketplace.common.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.marketplace.common.exception.InvalidTokenException;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class JwtServiceTest {

  private JwtService jwtService;

  @BeforeEach
  void setUp() {
    jwtService = new JwtService("test-secret-that-is-at-least-thirty-two-bytes-long", 15, 7);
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
