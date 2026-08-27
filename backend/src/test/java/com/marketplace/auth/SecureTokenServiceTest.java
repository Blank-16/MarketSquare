package com.marketplace.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.marketplace.auth.security.SecureTokenService;
import org.junit.jupiter.api.Test;

class SecureTokenServiceTest {

  @Test
  void issuesUnpredictableUrlSafeTokensAndStoresOnlyTheirHash() {
    SecureTokenService service = new SecureTokenService();

    SecureTokenService.IssuedToken first = service.issue();
    SecureTokenService.IssuedToken second = service.issue();

    assertThat(first.value()).hasSize(43).doesNotContain("=", "+", "/");
    assertThat(first.hash()).hasSize(64).isNotEqualTo(first.value());
    assertThat(first.value()).isNotEqualTo(second.value());
    assertThat(service.matches(first.value(), first.hash())).isTrue();
    assertThat(service.matches(second.value(), first.hash())).isFalse();
  }
}
