package com.marketplace.payment.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;

/** A card dispute opened against a captured payment, tracked until Stripe closes it. */
@Entity
@Table(name = "payment_disputes")
public class PaymentDispute {

  @Id @GeneratedValue private UUID id;

  @Column(name = "payment_id", nullable = false)
  private UUID paymentId;

  @Column(name = "stripe_dispute_id", nullable = false, updatable = false)
  private String stripeDisputeId;

  @Column(nullable = false)
  private String status;

  private String reason;

  @Column(name = "amount_minor", nullable = false)
  private long amountMinor;

  @Column(nullable = false, length = 3)
  private String currency;

  @Column(name = "evidence_due_by")
  private Instant evidenceDueBy;

  @CreationTimestamp
  @Column(name = "opened_at", updatable = false)
  private Instant openedAt;

  @Column(name = "closed_at")
  private Instant closedAt;

  @Version private long version;

  protected PaymentDispute() {
    // JPA
  }

  public PaymentDispute(
      UUID paymentId,
      String stripeDisputeId,
      String status,
      String reason,
      long amountMinor,
      String currency,
      Instant evidenceDueBy,
      Instant closedAt) {
    this.paymentId = paymentId;
    this.stripeDisputeId = stripeDisputeId;
    this.status = status;
    this.reason = reason;
    this.amountMinor = amountMinor;
    this.currency = currency.toUpperCase();
    this.evidenceDueBy = evidenceDueBy;
    this.closedAt = closedAt;
  }

  /**
   * Applies a status reported by Stripe. A closed dispute is final, so a late or duplicate event
   * cannot reopen it. Returns whether anything changed.
   */
  public boolean apply(String newStatus, boolean closed, Instant now) {
    if (closedAt != null) {
      return false;
    }
    if (closed) {
      status = newStatus;
      closedAt = now;
      return true;
    }
    if (status.equals(newStatus)) {
      return false;
    }
    status = newStatus;
    return true;
  }

  public UUID getId() {
    return id;
  }

  public UUID getPaymentId() {
    return paymentId;
  }

  public String getStripeDisputeId() {
    return stripeDisputeId;
  }

  public String getStatus() {
    return status;
  }

  public String getReason() {
    return reason;
  }

  public long getAmountMinor() {
    return amountMinor;
  }

  public String getCurrency() {
    return currency;
  }

  public Instant getEvidenceDueBy() {
    return evidenceDueBy;
  }

  public Instant getOpenedAt() {
    return openedAt;
  }

  public Instant getClosedAt() {
    return closedAt;
  }
}
