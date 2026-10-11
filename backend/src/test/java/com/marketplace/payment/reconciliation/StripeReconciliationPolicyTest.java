package com.marketplace.payment.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class StripeReconciliationPolicyTest {

  private static final Instant CREATED = Instant.parse("2026-12-05T08:00:00Z");
  private static final UUID ORDER = UUID.randomUUID();

  private static StripeSessionSnapshot session(String paymentStatus) {
    return new StripeSessionSnapshot(
        "cs_1", ORDER, CREATED, paymentStatus, "pi_1", null, false, false);
  }

  private static StripeSessionSnapshot sessionWithCharge(
      long refundedMinor, boolean fullyRefunded, boolean disputed) {
    return new StripeSessionSnapshot(
        "cs_1", ORDER, CREATED, "paid", "pi_1", refundedMinor, fullyRefunded, disputed);
  }

  private static LocalPayment local(String status) {
    return new LocalPayment("cs_1", UUID.randomUUID(), ORDER, status, "pi_1", null, false);
  }

  private static LocalPayment local(String status, Long refundedMinor, boolean hasDispute) {
    return new LocalPayment(
        "cs_1", UUID.randomUUID(), ORDER, status, "pi_1", refundedMinor, hasDispute);
  }

  private static List<FindingType> types(List<ReconciliationFinding> findings) {
    return findings.stream().map(ReconciliationFinding::type).toList();
  }

  @Test
  void aPaidSessionForOurOrderWithNoLocalPaymentIsReported() {
    assertThat(types(StripeReconciliationPolicy.evaluate(session("paid"), null)))
        .containsExactly(FindingType.STRIPE_PAID_UNKNOWN_LOCALLY);
  }

  @Test
  void aSessionWithoutOurOrderIdIsNotOurs() {
    StripeSessionSnapshot foreign =
        new StripeSessionSnapshot("cs_9", null, CREATED, "paid", "pi_9", null, false, false);

    assertThat(StripeReconciliationPolicy.evaluate(foreign, null)).isEmpty();
  }

  @Test
  void anUnpaidSessionWithNoLocalPaymentIsAnAbandonedCheckout() {
    assertThat(StripeReconciliationPolicy.evaluate(session("unpaid"), null)).isEmpty();
  }

  @Test
  void aPaidSessionWhoseLocalPaymentNeverCapturedIsReported() {
    assertThat(types(StripeReconciliationPolicy.evaluate(session("paid"), local("CREATED"))))
        .containsExactly(FindingType.STRIPE_PAID_LOCAL_NOT_CAPTURED);
    assertThat(types(StripeReconciliationPolicy.evaluate(session("paid"), local("FAILED"))))
        .containsExactly(FindingType.STRIPE_PAID_LOCAL_NOT_CAPTURED);
  }

  @Test
  void aCapturedPaymentMatchingAPaidSessionIsClean() {
    assertThat(StripeReconciliationPolicy.evaluate(session("paid"), local("CAPTURED"))).isEmpty();
  }

  @Test
  void aSessionThatNeededNoPaymentCountsAsSettled() {
    assertThat(
            StripeReconciliationPolicy.evaluate(session("no_payment_required"), local("CAPTURED")))
        .isEmpty();
  }

  @Test
  void aCreatedPaymentOnAnUnpaidSessionIsJustWaitingForSettlement() {
    assertThat(StripeReconciliationPolicy.evaluate(session("unpaid"), local("CREATED"))).isEmpty();
  }

  @Test
  void aLocalCapturedOrRefundedPaymentOnAnUnpaidSessionIsReported() {
    assertThat(types(StripeReconciliationPolicy.evaluate(session("unpaid"), local("CAPTURED"))))
        .containsExactly(FindingType.LOCAL_CAPTURED_STRIPE_NOT_PAID);
    assertThat(types(StripeReconciliationPolicy.evaluate(session("unpaid"), local("REFUNDED"))))
        .containsExactly(FindingType.LOCAL_CAPTURED_STRIPE_NOT_PAID);
  }

  @Test
  void differentPaymentIntentsAreReported() {
    LocalPayment other =
        new LocalPayment("cs_1", UUID.randomUUID(), ORDER, "CAPTURED", "pi_2", null, false);

    assertThat(types(StripeReconciliationPolicy.evaluate(session("paid"), other)))
        .containsExactly(FindingType.PAYMENT_INTENT_MISMATCH);
  }

  @Test
  void aFullRefundAtStripeAgainstACapturedPaymentIsReportedOnce() {
    List<ReconciliationFinding> findings =
        StripeReconciliationPolicy.evaluate(
            sessionWithCharge(4000, true, false), local("CAPTURED"));

    assertThat(types(findings)).containsExactly(FindingType.STRIPE_REFUNDED_LOCAL_CAPTURED);
  }

  @Test
  void aPartialRefundTheLocalRecordLacksIsReported() {
    assertThat(
            types(
                StripeReconciliationPolicy.evaluate(
                    sessionWithCharge(1500, false, false), local("CAPTURED"))))
        .containsExactly(FindingType.REFUND_AMOUNT_MISMATCH);
  }

  @Test
  void aPartialRefundTheLocalRecordMatchesIsClean() {
    assertThat(
            StripeReconciliationPolicy.evaluate(
                sessionWithCharge(1500, false, false), local("CAPTURED", 1500L, false)))
        .isEmpty();
  }

  @Test
  void aPlatformRefundWhoseWebhookNeverRecordedTheAmountIsReported() {
    assertThat(
            types(
                StripeReconciliationPolicy.evaluate(
                    sessionWithCharge(4000, true, false), local("REFUNDED", null, false))))
        .containsExactly(FindingType.REFUND_AMOUNT_MISMATCH);
  }

  @Test
  void aFullRefundRecordedLocallyIsClean() {
    assertThat(
            StripeReconciliationPolicy.evaluate(
                sessionWithCharge(4000, true, false), local("REFUNDED", 4000L, false)))
        .isEmpty();
  }

  @Test
  void aSessionWithoutAChargeSkipsRefundAndDisputeChecks() {
    assertThat(StripeReconciliationPolicy.evaluate(session("paid"), local("CAPTURED", null, false)))
        .isEmpty();
  }

  @Test
  void aDisputedChargeWithNoLocalDisputeIsReported() {
    assertThat(
            types(
                StripeReconciliationPolicy.evaluate(
                    sessionWithCharge(0, false, true), local("CAPTURED", 0L, false))))
        .containsExactly(FindingType.DISPUTE_NOT_RECORDED);
  }

  @Test
  void aDisputedChargeWithALocalDisputeIsClean() {
    assertThat(
            StripeReconciliationPolicy.evaluate(
                sessionWithCharge(0, false, true), local("CAPTURED", 0L, true)))
        .isEmpty();
  }

  @Test
  void findingsCarryTheSessionTimeAndTheOrder() {
    ReconciliationFinding finding =
        StripeReconciliationPolicy.evaluate(session("paid"), local("CREATED")).get(0);

    assertThat(finding.sessionId()).isEqualTo("cs_1");
    assertThat(finding.orderId()).isEqualTo(ORDER);
    assertThat(finding.sessionCreatedAt()).isEqualTo(CREATED);
    assertThat(finding.detail()).contains("paid").contains("CREATED");
  }

  @Test
  void aSettledLocalPaymentStripeDidNotReturnIsReported() {
    ReconciliationFinding finding =
        StripeReconciliationPolicy.missingAtStripe("cs_7", ORDER, CREATED);

    assertThat(finding.type()).isEqualTo(FindingType.LOCAL_PAYMENT_NOT_AT_STRIPE);
    assertThat(finding.sessionCreatedAt()).isEqualTo(CREATED);
  }
}
