package com.marketplace.auth.mfa;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;

@Entity
@Table(name = "staff_mfa_recovery_codes")
public class MfaRecoveryCode {

  @Id @GeneratedValue private UUID id;

  @Column(name = "user_id", nullable = false)
  private UUID userId;

  @Column(name = "code_hash", nullable = false, length = 64)
  private String codeHash;

  @Column(name = "used_at")
  private Instant usedAt;

  @CreationTimestamp
  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  protected MfaRecoveryCode() {
    // Required by JPA.
  }

  public MfaRecoveryCode(UUID userId, String codeHash) {
    this.userId = userId;
    this.codeHash = codeHash;
  }

  public boolean isUsed() {
    return usedAt != null;
  }

  public void use(Instant now) {
    if (isUsed()) {
      throw new IllegalStateException("Recovery code has already been used");
    }
    usedAt = now;
  }
}
