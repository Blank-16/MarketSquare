package com.marketplace.payment.reconciliation;

import java.time.Instant;
import java.util.UUID;

/**
 * What the comparison needs from a Stripe checkout session, free of Stripe types. Charge fields are
 * null when the session has no charge yet.
 */
public record StripeSessionSnapshot(
    String sessionId,
    UUID orderId,
    Instant createdAt,
    String paymentStatus,
    String paymentIntentId,
    Long chargeRefundedMinor,
    boolean chargeFullyRefunded,
    boolean chargeDisputed) {

  /** Everything except an unpaid session counts as settled, matching the webhook policy. */
  public boolean settled() {
    return paymentStatus != null && !"unpaid".equals(paymentStatus);
  }
}
