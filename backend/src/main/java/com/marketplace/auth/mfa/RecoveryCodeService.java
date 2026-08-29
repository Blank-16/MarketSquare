package com.marketplace.auth.mfa;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Component;

/** Issues high-entropy recovery codes while retaining only one-way hashes. */
@Component
public class RecoveryCodeService {

  static final int RECOVERY_CODE_COUNT = 10;
  private static final int CODE_BYTES = 10;
  private static final int GROUP_SIZE = 4;

  private final SecureRandom secureRandom;

  public RecoveryCodeService() {
    this(new SecureRandom());
  }

  RecoveryCodeService(SecureRandom secureRandom) {
    this.secureRandom = secureRandom;
  }

  public List<IssuedRecoveryCode> issue() {
    List<IssuedRecoveryCode> codes = new ArrayList<>(RECOVERY_CODE_COUNT);
    for (int index = 0; index < RECOVERY_CODE_COUNT; index++) {
      byte[] random = new byte[CODE_BYTES];
      secureRandom.nextBytes(random);
      String compact = Base32Codec.encode(random);
      String formatted = compact.substring(0, GROUP_SIZE) + '-' + compact.substring(GROUP_SIZE);
      codes.add(new IssuedRecoveryCode(formatted, hash(formatted)));
    }
    return List.copyOf(codes);
  }

  public String hash(String code) {
    String normalized = normalize(code);
    try {
      MessageDigest digest = MessageDigest.getInstance("SHA-256");
      return HexFormat.of()
          .formatHex(digest.digest(normalized.getBytes(StandardCharsets.US_ASCII)));
    } catch (NoSuchAlgorithmException ex) {
      throw new IllegalStateException("SHA-256 is unavailable", ex);
    }
  }

  private String normalize(String code) {
    if (code == null) {
      return "";
    }
    return code.trim().replace("-", "").toUpperCase(Locale.ROOT);
  }

  public record IssuedRecoveryCode(String value, String hash) {}
}
