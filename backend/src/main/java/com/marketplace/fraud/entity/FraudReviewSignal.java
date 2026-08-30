package com.marketplace.fraud.entity;

import com.marketplace.fraud.policy.FraudSignal;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "fraud_review_signals")
public class FraudReviewSignal {

  @Id @GeneratedValue private UUID id;

  @Column(name = "review_id", nullable = false)
  private UUID reviewId;

  @Column(name = "signal_code", nullable = false, length = 40)
  private String signalCode;

  @Column(nullable = false)
  private int points;

  @Column(nullable = false, length = 255)
  private String evidence;

  protected FraudReviewSignal() {}

  public FraudReviewSignal(UUID reviewId, FraudSignal signal) {
    this.reviewId = reviewId;
    this.signalCode = signal.code().name();
    this.points = signal.points();
    this.evidence = signal.evidence();
  }

  public UUID getReviewId() {
    return reviewId;
  }

  public String getSignalCode() {
    return signalCode;
  }

  public int getPoints() {
    return points;
  }

  public String getEvidence() {
    return evidence;
  }
}
