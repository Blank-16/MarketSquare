package com.marketplace.auth.mfa;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class MfaCredentialTest {

  private static final Instant NOW = Instant.parse("2026-08-24T10:00:00Z");

  @Test
  void blocksAfterTenConsecutiveFailures() {
    MfaCredential credential =
        new MfaCredential(UUID.randomUUID(), new byte[36], new byte[12], NOW);

    for (int attempt = 0; attempt < 10; attempt++) {
      credential.recordFailedAttempt(NOW);
    }

    assertThat(credential.isBlocked(NOW.plusSeconds(1))).isTrue();
    assertThat(credential.getBlockedUntil()).isEqualTo(NOW.plusSeconds(900));
  }

  @Test
  void requiresTotpCountersToAdvance() {
    MfaCredential credential =
        new MfaCredential(UUID.randomUUID(), new byte[36], new byte[12], NOW);
    credential.enable(100, NOW);

    assertThatThrownBy(() -> credential.recordSuccessfulTotp(100, NOW.plusSeconds(30)))
        .isInstanceOf(IllegalArgumentException.class);
  }
}
