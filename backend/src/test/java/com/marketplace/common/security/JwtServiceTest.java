package com.marketplace.common.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.marketplace.common.exception.InvalidTokenException;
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
        jwtService.parseAccessToken(jwtService.generateAccessToken(userId, "BUYER"));

    assertThat(principal.userId()).isEqualTo(userId);
    assertThat(principal.role()).isEqualTo("BUYER");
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
