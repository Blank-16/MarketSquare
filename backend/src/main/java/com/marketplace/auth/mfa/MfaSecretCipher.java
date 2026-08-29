package com.marketplace.auth.mfa;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import java.util.UUID;
import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Encrypts TOTP seeds with authenticated encryption and binds ciphertext to its owning user. */
@Component
public class MfaSecretCipher {

  private static final String TRANSFORMATION = "AES/GCM/NoPadding";
  private static final int KEY_BYTES = 32;
  private static final int NONCE_BYTES = 12;
  private static final int AUTHENTICATION_TAG_BITS = 128;

  private final SecretKey encryptionKey;
  private final SecureRandom secureRandom;

  @Autowired
  public MfaSecretCipher(@Value("${marketplace.auth.mfa.encryption-key}") String encodedKey) {
    this(encodedKey, new SecureRandom());
  }

  MfaSecretCipher(String encodedKey, SecureRandom secureRandom) {
    byte[] keyBytes;
    try {
      keyBytes = Base64.getDecoder().decode(encodedKey);
    } catch (IllegalArgumentException ex) {
      throw new IllegalStateException("MFA encryption key must be valid Base64", ex);
    }
    if (keyBytes.length != KEY_BYTES) {
      throw new IllegalStateException("MFA encryption key must decode to exactly 32 bytes");
    }
    this.encryptionKey = new SecretKeySpec(keyBytes, "AES");
    this.secureRandom = secureRandom;
    Arrays.fill(keyBytes, (byte) 0);
  }

  public EncryptedSecret encrypt(UUID userId, byte[] plaintext) {
    byte[] nonce = new byte[NONCE_BYTES];
    secureRandom.nextBytes(nonce);
    return new EncryptedSecret(transform(Cipher.ENCRYPT_MODE, userId, plaintext, nonce), nonce);
  }

  public byte[] decrypt(UUID userId, byte[] ciphertext, byte[] nonce) {
    if (nonce.length != NONCE_BYTES) {
      throw new IllegalStateException("Stored MFA nonce has an invalid length");
    }
    return transform(Cipher.DECRYPT_MODE, userId, ciphertext, nonce);
  }

  private byte[] transform(int mode, UUID userId, byte[] input, byte[] nonce) {
    try {
      Cipher cipher = Cipher.getInstance(TRANSFORMATION);
      cipher.init(mode, encryptionKey, new GCMParameterSpec(AUTHENTICATION_TAG_BITS, nonce));
      cipher.updateAAD(userId.toString().getBytes(StandardCharsets.UTF_8));
      return cipher.doFinal(input);
    } catch (GeneralSecurityException ex) {
      throw new IllegalStateException("MFA secret encryption operation failed", ex);
    }
  }

  public record EncryptedSecret(byte[] ciphertext, byte[] nonce) {
    public EncryptedSecret {
      ciphertext = Arrays.copyOf(ciphertext, ciphertext.length);
      nonce = Arrays.copyOf(nonce, nonce.length);
    }

    @Override
    public byte[] ciphertext() {
      return Arrays.copyOf(ciphertext, ciphertext.length);
    }

    @Override
    public byte[] nonce() {
      return Arrays.copyOf(nonce, nonce.length);
    }
  }
}
