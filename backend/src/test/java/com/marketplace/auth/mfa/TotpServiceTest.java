package com.marketplace.auth.mfa;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

class TotpServiceTest {

  @Test
  void matchesTheRfc6238Sha1TestVector() {
    Instant instant = Instant.ofEpochSecond(59);
    TotpService service = new TotpService(Clock.fixed(instant, ZoneOffset.UTC), new SecureRandom());
    byte[] secret = "12345678901234567890".getBytes(StandardCharsets.US_ASCII);

    String code = service.generateCode(secret, service.counterAt(instant), 8);

    assertThat(code).isEqualTo("94287082");
  }

  @Test
  void rejectsAReplayedCounter() {
    Instant instant = Instant.parse("2026-08-24T10:00:00Z");
    TotpService service = new TotpService(Clock.fixed(instant, ZoneOffset.UTC), new SecureRandom());
    byte[] secret = "12345678901234567890".getBytes(StandardCharsets.US_ASCII);
    long counter = service.counterAt(instant);
    String code = service.generateCode(secret, counter, TotpService.DIGITS);

    assertThat(service.findMatchingCounter(secret, code, counter)).isEmpty();
  }

  @Test
  void acceptsOneAdjacentClockStep() {
    Instant instant = Instant.parse("2026-08-24T10:00:00Z");
    TotpService service = new TotpService(Clock.fixed(instant, ZoneOffset.UTC), new SecureRandom());
    byte[] secret = "12345678901234567890".getBytes(StandardCharsets.US_ASCII);
    long priorCounter = service.counterAt(instant) - 1;
    String code = service.generateCode(secret, priorCounter, TotpService.DIGITS);

    assertThat(service.findMatchingCounter(secret, code, null)).hasValue(priorCounter);
  }
}
