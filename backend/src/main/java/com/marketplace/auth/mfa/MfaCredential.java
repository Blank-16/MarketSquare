package com.marketplace.auth.mfa;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;

@Entity
@Table(name = "staff_mfa_credentials")
public class MfaCredential {

  private static final int ATTEMPTS_BEFORE_BLOCK = 10;
  private static final Duration BLOCK_DURATION = Duration.ofMinutes(15);

  @Id
  @Column(name = "user_id", nullable = false)
  private UUID userId;

  @Column(name = "encrypted_secret", nullable = false)
  private byte[] encryptedSecret;

  @Column(name = "secret_nonce", nullable = false)
  private byte[] secretNonce;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 24)
  private MfaCredentialState status;

  @Column(name = "last_verified_counter")
  private Long lastVerifiedCounter;

  @Column(name = "failed_attempts", nullable = false)
  private int failedAttempts;

  @Column(name = "blocked_until")
  private Instant blockedUntil;

  @Column(name = "enabled_at")
  private Instant enabledAt;

  @CreationTimestamp
  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  @Version
  @Column(nullable = false)
  private long version;

  protected MfaCredential() {
    // Required by JPA.
  }

  public MfaCredential(UUID userId, byte[] encryptedSecret, byte[] secretNonce, Instant createdAt) {
    this.userId = userId;
    replacePendingSecret(encryptedSecret, secretNonce, createdAt);
  }

  public UUID getUserId() {
    return userId;
  }

  public byte[] getEncryptedSecret() {
    return Arrays.copyOf(encryptedSecret, encryptedSecret.length);
  }

  public byte[] getSecretNonce() {
    return Arrays.copyOf(secretNonce, secretNonce.length);
  }

  public MfaCredentialState getStatus() {
    return status;
  }

  public Long getLastVerifiedCounter() {
    return lastVerifiedCounter;
  }

  public Instant getBlockedUntil() {
    return blockedUntil;
  }

  public boolean isEnabled() {
    return status == MfaCredentialState.ENABLED;
  }

  public boolean isBlocked(Instant now) {
    return blockedUntil != null && now.isBefore(blockedUntil);
  }

  public void replacePendingSecret(byte[] ciphertext, byte[] nonce, Instant now) {
    if (status == MfaCredentialState.ENABLED) {
      throw new IllegalStateException("An enabled MFA credential cannot be replaced");
    }
    encryptedSecret = Arrays.copyOf(ciphertext, ciphertext.length);
    secretNonce = Arrays.copyOf(nonce, nonce.length);
    status = MfaCredentialState.PENDING;
    lastVerifiedCounter = null;
    failedAttempts = 0;
    blockedUntil = null;
    enabledAt = null;
    updatedAt = now;
  }

  public void enable(long verifiedCounter, Instant now) {
    if (status != MfaCredentialState.PENDING) {
      throw new IllegalStateException("Only a pending MFA credential can be enabled");
    }
    status = MfaCredentialState.ENABLED;
    enabledAt = now;
    recordSuccessfulTotp(verifiedCounter, now);
  }

  public void recordSuccessfulTotp(long verifiedCounter, Instant now) {
    if (lastVerifiedCounter != null && verifiedCounter <= lastVerifiedCounter) {
      throw new IllegalArgumentException("TOTP counter must advance");
    }
    lastVerifiedCounter = verifiedCounter;
    clearFailures(now);
  }

  public void recordSuccessfulRecoveryCode(Instant now) {
    clearFailures(now);
  }

  public void recordFailedAttempt(Instant now) {
    if (blockedUntil != null && !now.isBefore(blockedUntil)) {
      failedAttempts = 0;
      blockedUntil = null;
    }
    failedAttempts++;
    if (failedAttempts >= ATTEMPTS_BEFORE_BLOCK) {
      failedAttempts = 0;
      blockedUntil = now.plus(BLOCK_DURATION);
    }
    updatedAt = now;
  }

  private void clearFailures(Instant now) {
    failedAttempts = 0;
    blockedUntil = null;
    updatedAt = now;
  }
}
