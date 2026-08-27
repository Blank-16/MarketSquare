package com.marketplace.auth.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import org.springframework.stereotype.Component;

@Component
public class SecureTokenService {

  private static final int TOKEN_BYTES = 32;

  private final SecureRandom secureRandom;

  public SecureTokenService() {
    this(new SecureRandom());
  }

  SecureTokenService(SecureRandom secureRandom) {
    this.secureRandom = secureRandom;
  }

  public IssuedToken issue() {
    byte[] bytes = new byte[TOKEN_BYTES];
    secureRandom.nextBytes(bytes);
    String value = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    return new IssuedToken(value, hash(value));
  }

  public String hash(String value) {
    try {
      byte[] digest =
          MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(digest);
    } catch (NoSuchAlgorithmException ex) {
      throw new IllegalStateException("SHA-256 is unavailable", ex);
    }
  }

  public boolean matches(String value, String expectedHash) {
    return MessageDigest.isEqual(
        hash(value).getBytes(StandardCharsets.US_ASCII),
        expectedHash.getBytes(StandardCharsets.US_ASCII));
  }

  public record IssuedToken(String value, String hash) {}
}
