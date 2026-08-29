package com.marketplace.auth.mfa;

import java.nio.ByteBuffer;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.OptionalLong;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/** Implements the RFC 6238 TOTP profile used by common authenticator applications. */
@Component
public class TotpService {

  static final int SECRET_BYTES = 20;
  static final int DIGITS = 6;
  static final long TIME_STEP_SECONDS = 30;
  private static final int ALLOWED_CLOCK_STEPS = 1;
  private static final String HMAC_ALGORITHM = "HmacSHA1";

  private final Clock clock;
  private final SecureRandom secureRandom;

  @Autowired
  public TotpService(Clock clock) {
    this(clock, new SecureRandom());
  }

  TotpService(Clock clock, SecureRandom secureRandom) {
    this.clock = clock;
    this.secureRandom = secureRandom;
  }

  public byte[] generateSecret() {
    byte[] secret = new byte[SECRET_BYTES];
    secureRandom.nextBytes(secret);
    return secret;
  }

  public OptionalLong findMatchingCounter(byte[] secret, String code, Long lastVerifiedCounter) {
    if (code == null || !code.matches("\\d{" + DIGITS + "}")) {
      return OptionalLong.empty();
    }
    long currentCounter = counterAt(clock.instant());
    for (int offset = -ALLOWED_CLOCK_STEPS; offset <= ALLOWED_CLOCK_STEPS; offset++) {
      long candidateCounter = currentCounter + offset;
      if (candidateCounter < 0
          || (lastVerifiedCounter != null && candidateCounter <= lastVerifiedCounter)) {
        continue;
      }
      if (constantTimeEquals(code, generateCode(secret, candidateCounter, DIGITS))) {
        return OptionalLong.of(candidateCounter);
      }
    }
    return OptionalLong.empty();
  }

  long counterAt(Instant instant) {
    return Math.floorDiv(instant.getEpochSecond(), TIME_STEP_SECONDS);
  }

  String generateCode(byte[] secret, long counter, int digits) {
    try {
      Mac mac = Mac.getInstance(HMAC_ALGORITHM);
      mac.init(new SecretKeySpec(secret, HMAC_ALGORITHM));
      byte[] hash = mac.doFinal(ByteBuffer.allocate(Long.BYTES).putLong(counter).array());
      int offset = hash[hash.length - 1] & 0x0f;
      int binary =
          ((hash[offset] & 0x7f) << 24)
              | ((hash[offset + 1] & 0xff) << 16)
              | ((hash[offset + 2] & 0xff) << 8)
              | (hash[offset + 3] & 0xff);
      int modulus = powerOfTen(digits);
      return String.format(java.util.Locale.ROOT, "%0" + digits + "d", binary % modulus);
    } catch (GeneralSecurityException ex) {
      throw new IllegalStateException("TOTP generation is unavailable", ex);
    }
  }

  private int powerOfTen(int exponent) {
    int result = 1;
    for (int index = 0; index < exponent; index++) {
      result *= 10;
    }
    return result;
  }

  private boolean constantTimeEquals(String submitted, String expected) {
    int difference = submitted.length() ^ expected.length();
    int length = Math.min(submitted.length(), expected.length());
    for (int index = 0; index < length; index++) {
      difference |= submitted.charAt(index) ^ expected.charAt(index);
    }
    return difference == 0;
  }
}
