package com.marketplace.payment.reconciliation;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** Pure comparison of one Stripe session against its local payment. */
final class StripeReconciliationPolicy {

  private static final Set<String> NOT_CAPTURED = Set.of("CREATED", "FAILED");
  private static final Set<String> CAPTURED = Set.of("CAPTURED", "REFUNDED");

  private StripeReconciliationPolicy() {}

  static List<ReconciliationFinding> evaluate(StripeSessionSnapshot stripe, LocalPayment local) {
    List<ReconciliationFinding> findings = new ArrayList<>();
    if (local == null) {
      // A session without our order id belongs to something else on the account.
      if (stripe.settled() && stripe.orderId() != null) {
        findings.add(
            finding(
                stripe,
                stripe.orderId(),
                FindingType.STRIPE_PAID_UNKNOWN_LOCALLY,
                "Stripe session is " + stripe.paymentStatus() + " and no local payment exists"));
      }
      return findings;
    }

    if (stripe.settled()) {
      if (NOT_CAPTURED.contains(local.status())) {
        findings.add(
            finding(
                stripe,
                local.orderId(),
                FindingType.STRIPE_PAID_LOCAL_NOT_CAPTURED,
                "Stripe session is "
                    + stripe.paymentStatus()
                    + "; local payment is "
                    + local.status()));
      }
      if (stripe.paymentIntentId() != null
          && local.paymentIntentId() != null
          && !stripe.paymentIntentId().equals(local.paymentIntentId())) {
        findings.add(
            finding(
                stripe,
                local.orderId(),
                FindingType.PAYMENT_INTENT_MISMATCH,
                "Stripe has "
                    + stripe.paymentIntentId()
                    + "; local has "
                    + local.paymentIntentId()));
      }
      addChargeFindings(stripe, local, findings);
    } else if (CAPTURED.contains(local.status())) {
      findings.add(
          finding(
              stripe,
              local.orderId(),
              FindingType.LOCAL_CAPTURED_STRIPE_NOT_PAID,
              "Local payment is " + local.status() + "; Stripe session is unpaid"));
    }
    return findings;
  }

  private static void addChargeFindings(
      StripeSessionSnapshot stripe, LocalPayment local, List<ReconciliationFinding> findings) {
    if (stripe.chargeRefundedMinor() == null) {
      return;
    }
    long localRefunded = local.refundedMinor() == null ? 0L : local.refundedMinor();
    if (stripe.chargeFullyRefunded() && "CAPTURED".equals(local.status())) {
      findings.add(
          finding(
              stripe,
              local.orderId(),
              FindingType.STRIPE_REFUNDED_LOCAL_CAPTURED,
              "Stripe refunded "
                  + stripe.chargeRefundedMinor()
                  + " in full; local payment is CAPTURED"));
    } else if (localRefunded != stripe.chargeRefundedMinor()) {
      findings.add(
          finding(
              stripe,
              local.orderId(),
              FindingType.REFUND_AMOUNT_MISMATCH,
              "Stripe refunded "
                  + stripe.chargeRefundedMinor()
                  + "; local records "
                  + localRefunded));
    }
    if (stripe.chargeDisputed() && !local.hasDispute()) {
      findings.add(
          finding(
              stripe,
              local.orderId(),
              FindingType.DISPUTE_NOT_RECORDED,
              "Charge is disputed at Stripe and no local dispute exists"));
    }
  }

  static ReconciliationFinding missingAtStripe(
      String sessionId, UUID orderId, Instant paymentCreatedAt) {
    return new ReconciliationFinding(
        sessionId,
        orderId,
        FindingType.LOCAL_PAYMENT_NOT_AT_STRIPE,
        "Local payment is settled and Stripe returned no such session",
        paymentCreatedAt);
  }

  private static ReconciliationFinding finding(
      StripeSessionSnapshot stripe, UUID orderId, FindingType type, String detail) {
    return new ReconciliationFinding(
        stripe.sessionId(),
        orderId != null ? orderId : stripe.orderId(),
        type,
        detail,
        stripe.createdAt());
  }
}
