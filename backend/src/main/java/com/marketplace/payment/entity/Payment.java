package com.marketplace.payment.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;

@Entity
@Table(name = "payments")
public class Payment {

  @Id @GeneratedValue private UUID id;

  @Column(name = "order_id", nullable = false)
  private UUID orderId;

  @Column(name = "stripe_session_id", nullable = false)
  private String stripeSessionId;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  private PaymentStatus status;

  @Column(nullable = false)
  private BigDecimal amount;

  @Column(name = "payment_intent_id")
  private String paymentIntentId;

  @Column(name = "presentment_amount")
  private Long presentmentAmount;

  @Column(name = "presentment_currency", length = 3)
  private String presentmentCurrency;

  @Column(name = "stripe_refund_id")
  private String stripeRefundId;

  @Column(name = "refunded_minor")
  private Long refundedMinor;

  @CreationTimestamp
  @Column(name = "created_at", updatable = false)
  private Instant createdAt;

  @Version private long version;

  protected Payment() {
    // JPA
  }

  public Payment(UUID orderId, String stripeSessionId, BigDecimal amount) {
    this.orderId = orderId;
    this.stripeSessionId = stripeSessionId;
    this.amount = amount;
    this.status = PaymentStatus.CREATED;
  }

  public boolean markCaptured(
      String paymentIntentId, Long presentmentAmount, String presentmentCurrency) {
    if (status != PaymentStatus.CREATED) {
      return false;
    }
    this.status = PaymentStatus.CAPTURED;
    this.paymentIntentId = paymentIntentId;
    this.presentmentAmount = presentmentAmount;
    this.presentmentCurrency =
        presentmentCurrency == null ? null : presentmentCurrency.toUpperCase();
    return true;
  }

  public boolean markFailed() {
    if (status != PaymentStatus.CREATED) {
      return false;
    }
    this.status = PaymentStatus.FAILED;
    return true;
  }

  public void markRefunded(String stripeRefundId) {
    this.status = PaymentStatus.REFUNDED;
    this.stripeRefundId = stripeRefundId;
  }

  /**
   * Applies a refund total reported by Stripe, including refunds made outside the platform. The
   * total never decreases, and only a full refund moves a captured payment to {@code REFUNDED}.
   * Returns whether anything changed, so duplicate and reordered deliveries are no-ops.
   */
  public boolean recordRefund(long totalRefundedMinor, boolean fullyRefunded) {
    if (status != PaymentStatus.CAPTURED && status != PaymentStatus.REFUNDED) {
      return false;
    }
    boolean changed = false;
    if (refundedMinor == null || totalRefundedMinor > refundedMinor) {
      refundedMinor = totalRefundedMinor;
      changed = true;
    }
    if (fullyRefunded && status == PaymentStatus.CAPTURED) {
      status = PaymentStatus.REFUNDED;
      changed = true;
    }
    return changed;
  }

  public UUID getId() {
    return id;
  }

  public UUID getOrderId() {
    return orderId;
  }

  public String getStripeSessionId() {
    return stripeSessionId;
  }

  public PaymentStatus getStatus() {
    return status;
  }

  public BigDecimal getAmount() {
    return amount;
  }

  public String getPaymentIntentId() {
    return paymentIntentId;
  }

  public Long getPresentmentAmount() {
    return presentmentAmount;
  }

  public String getPresentmentCurrency() {
    return presentmentCurrency;
  }

  public String getStripeRefundId() {
    return stripeRefundId;
  }

  public Long getRefundedMinor() {
    return refundedMinor;
  }
}
