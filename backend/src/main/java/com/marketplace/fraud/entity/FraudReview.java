package com.marketplace.fraud.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "fraud_reviews")
public class FraudReview {

  @Id @GeneratedValue private UUID id;

  @Column(name = "order_id", nullable = false, unique = true)
  private UUID orderId;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 24)
  private FraudReviewStatus status;

  @Column(name = "policy_version", nullable = false, length = 32)
  private String policyVersion;

  @Column(name = "risk_score", nullable = false)
  private int riskScore;

  @Column(name = "reviewed_by")
  private UUID reviewedBy;

  @Column(name = "decision_reason", length = 500)
  private String decisionReason;

  @Column(name = "reviewed_at")
  private Instant reviewedAt;

  @CreationTimestamp
  @Column(name = "created_at", nullable = false, updatable = false)
  private Instant createdAt;

  @UpdateTimestamp
  @Column(name = "updated_at", nullable = false)
  private Instant updatedAt;

  @Version private long version;

  protected FraudReview() {}

  public FraudReview(UUID orderId, String policyVersion, int riskScore) {
    if (riskScore < 0 || riskScore > 100) {
      throw new IllegalArgumentException("Risk score must be between 0 and 100");
    }
    this.orderId = orderId;
    this.policyVersion = policyVersion;
    this.riskScore = riskScore;
    this.status = FraudReviewStatus.PENDING;
  }

  public void approve(UUID actorUserId, String reason, Instant decidedAt) {
    decide(FraudReviewStatus.APPROVED, actorUserId, reason, decidedAt);
  }

  public void reject(UUID actorUserId, String reason, Instant decidedAt) {
    decide(FraudReviewStatus.REJECTED, actorUserId, reason, decidedAt);
  }

  public void cancel(String reason, Instant cancelledAt) {
    requirePending();
    status = FraudReviewStatus.CANCELLED;
    decisionReason = requireReason(reason);
    reviewedAt = cancelledAt;
  }

  private void decide(
      FraudReviewStatus decision, UUID actorUserId, String reason, Instant decidedAt) {
    requirePending();
    status = decision;
    reviewedBy = actorUserId;
    decisionReason = requireReason(reason);
    reviewedAt = decidedAt;
  }

  private void requirePending() {
    if (status != FraudReviewStatus.PENDING) {
      throw new IllegalStateException("Only a pending review can be decided");
    }
  }

  private String requireReason(String reason) {
    String normalized = reason == null ? "" : reason.trim();
    if (normalized.isEmpty() || normalized.length() > 500) {
      throw new IllegalArgumentException("Review reason must contain between 1 and 500 characters");
    }
    return normalized;
  }

  public UUID getId() {
    return id;
  }

  public UUID getOrderId() {
    return orderId;
  }

  public FraudReviewStatus getStatus() {
    return status;
  }

  public String getPolicyVersion() {
    return policyVersion;
  }

  public int getRiskScore() {
    return riskScore;
  }

  public UUID getReviewedBy() {
    return reviewedBy;
  }

  public String getDecisionReason() {
    return decisionReason;
  }

  public Instant getReviewedAt() {
    return reviewedAt;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }
}
