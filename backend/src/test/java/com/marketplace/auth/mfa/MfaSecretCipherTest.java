package com.marketplace.auth.mfa;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class MfaSecretCipherTest {

  private static final String KEY =
      Base64.getEncoder()
          .encodeToString("0123456789abcdef0123456789abcdef".getBytes(StandardCharsets.US_ASCII));

  @Test
  void roundTripsASecretForItsOwningUser() {
    MfaSecretCipher cipher = new MfaSecretCipher(KEY, new SecureRandom());
    UUID userId = UUID.randomUUID();
    byte[] secret = "twenty-byte-secret!!".getBytes(StandardCharsets.US_ASCII);

    MfaSecretCipher.EncryptedSecret encrypted = cipher.encrypt(userId, secret);

    assertThat(encrypted.ciphertext()).isNotEqualTo(secret);
    assertThat(cipher.decrypt(userId, encrypted.ciphertext(), encrypted.nonce())).isEqualTo(secret);
  }

  @Test
  void rejectsCiphertextMovedToAnotherUser() {
    MfaSecretCipher cipher = new MfaSecretCipher(KEY, new SecureRandom());
    MfaSecretCipher.EncryptedSecret encrypted =
        cipher.encrypt(UUID.randomUUID(), "secret".getBytes(StandardCharsets.US_ASCII));

    assertThatThrownBy(
            () -> cipher.decrypt(UUID.randomUUID(), encrypted.ciphertext(), encrypted.nonce()))
        .isInstanceOf(IllegalStateException.class);
  }
}
