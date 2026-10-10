package com.marketplace.payment.entity;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class PaymentRefundTest {

  private static Payment captured() {
    Payment payment = new Payment(UUID.randomUUID(), "cs_1", new BigDecimal("40.00"));
    payment.markCaptured("pi_1", 4000L, "usd");
    return payment;
  }

  @Test
  void aFullRefundMovesACapturedPaymentToRefunded() {
    Payment payment = captured();

    assertThat(payment.recordRefund(4000L, true)).isTrue();

    assertThat(payment.getStatus()).isEqualTo(PaymentStatus.REFUNDED);
    assertThat(payment.getRefundedMinor()).isEqualTo(4000L);
  }

  @Test
  void aPartialRefundRecordsTheAmountAndLeavesTheStatus() {
    Payment payment = captured();

    assertThat(payment.recordRefund(1500L, false)).isTrue();

    assertThat(payment.getStatus()).isEqualTo(PaymentStatus.CAPTURED);
    assertThat(payment.getRefundedMinor()).isEqualTo(1500L);
  }

  @Test
  void aDuplicateDeliveryChangesNothing() {
    Payment payment = captured();
    payment.recordRefund(4000L, true);

    assertThat(payment.recordRefund(4000L, true)).isFalse();
  }

  @Test
  void aStaleSmallerTotalNeverLowersTheRecordedAmount() {
    Payment payment = captured();
    payment.recordRefund(3000L, false);

    assertThat(payment.recordRefund(1000L, false)).isFalse();

    assertThat(payment.getRefundedMinor()).isEqualTo(3000L);
  }

  @Test
  void aFullRefundAfterAPartialOneCompletesTheRefund() {
    Payment payment = captured();
    payment.recordRefund(1500L, false);

    assertThat(payment.recordRefund(4000L, true)).isTrue();

    assertThat(payment.getStatus()).isEqualTo(PaymentStatus.REFUNDED);
    assertThat(payment.getRefundedMinor()).isEqualTo(4000L);
  }

  @Test
  void aPlatformRefundThatAlreadyMarkedThePaymentStillRecordsTheAmount() {
    Payment payment = captured();
    payment.markRefunded("re_1");

    assertThat(payment.recordRefund(4000L, true)).isTrue();

    assertThat(payment.getStatus()).isEqualTo(PaymentStatus.REFUNDED);
    assertThat(payment.getStripeRefundId()).isEqualTo("re_1");
    assertThat(payment.getRefundedMinor()).isEqualTo(4000L);
  }

  @Test
  void paymentsThatWereNeverCapturedIgnoreRefunds() {
    Payment created = new Payment(UUID.randomUUID(), "cs_2", BigDecimal.TEN);
    Payment failed = new Payment(UUID.randomUUID(), "cs_3", BigDecimal.TEN);
    failed.markFailed();

    assertThat(created.recordRefund(1000L, true)).isFalse();
    assertThat(failed.recordRefund(1000L, true)).isFalse();
    assertThat(created.getStatus()).isEqualTo(PaymentStatus.CREATED);
    assertThat(failed.getStatus()).isEqualTo(PaymentStatus.FAILED);
  }
}
