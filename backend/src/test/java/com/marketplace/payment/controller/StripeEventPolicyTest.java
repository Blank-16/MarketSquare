package com.marketplace.payment.controller;

import static org.assertj.core.api.Assertions.assertThat;

import com.marketplace.payment.controller.StripeEventPolicy.Action;
import org.junit.jupiter.api.Test;

class StripeEventPolicyTest {

  @Test
  void aPaidCompletedSessionIsCaptured() {
    assertThat(StripeEventPolicy.decide(StripeEventPolicy.COMPLETED, "paid"))
        .isEqualTo(Action.CAPTURE);
    assertThat(StripeEventPolicy.decide(StripeEventPolicy.COMPLETED, "no_payment_required"))
        .isEqualTo(Action.CAPTURE);
  }

  @Test
  void aCompletedButUnpaidSessionWaitsForSettlement() {
    assertThat(StripeEventPolicy.decide(StripeEventPolicy.COMPLETED, "unpaid"))
        .isEqualTo(Action.AWAIT_SETTLEMENT);
  }

  @Test
  void asyncSuccessCapturesAndAsyncFailureOrExpiryFails() {
    assertThat(StripeEventPolicy.decide(StripeEventPolicy.ASYNC_SUCCEEDED, "paid"))
        .isEqualTo(Action.CAPTURE);
    assertThat(StripeEventPolicy.decide(StripeEventPolicy.ASYNC_FAILED, "unpaid"))
        .isEqualTo(Action.FAIL);
    assertThat(StripeEventPolicy.decide(StripeEventPolicy.EXPIRED, "unpaid"))
        .isEqualTo(Action.FAIL);
  }

  @Test
  void unknownOrMissingEventTypesAreIgnored() {
    assertThat(StripeEventPolicy.decide("payment_intent.payment_failed", "paid"))
        .isEqualTo(Action.IGNORE);
    assertThat(StripeEventPolicy.decide(null, "paid")).isEqualTo(Action.IGNORE);
  }

  @Test
  void theDispatchPassThroughForCompletedStillReachesTheCaptureHandler() {
    // The controller dispatches before the session is deserialised, so a missing status must not
    // be mistaken for an unsettled payment at that point.
    assertThat(StripeEventPolicy.decide(StripeEventPolicy.COMPLETED, null))
        .isEqualTo(Action.CAPTURE);
  }

  @Test
  void refundsAndDisputesAreRecorded() {
    assertThat(StripeEventPolicy.decide(StripeEventPolicy.CHARGE_REFUNDED, null))
        .isEqualTo(Action.RECORD_REFUND);
    assertThat(StripeEventPolicy.decide(StripeEventPolicy.DISPUTE_CREATED, null))
        .isEqualTo(Action.RECORD_DISPUTE);
    assertThat(StripeEventPolicy.decide(StripeEventPolicy.DISPUTE_CLOSED, null))
        .isEqualTo(Action.RECORD_DISPUTE);
  }

  @Test
  void onlyTheClosedDisputeEventClosesADispute() {
    assertThat(StripeEventPolicy.closesDispute(StripeEventPolicy.DISPUTE_CLOSED)).isTrue();
    assertThat(StripeEventPolicy.closesDispute(StripeEventPolicy.DISPUTE_CREATED)).isFalse();
  }

  @Test
  void unmatchedEventsAreRedeliveredOnlyWhenMoneyMoved() {
    assertThat(StripeEventPolicy.redeliverWhenUnresolved(Action.CAPTURE)).isTrue();
    assertThat(StripeEventPolicy.redeliverWhenUnresolved(Action.RECORD_REFUND)).isTrue();
    assertThat(StripeEventPolicy.redeliverWhenUnresolved(Action.RECORD_DISPUTE)).isTrue();
    assertThat(StripeEventPolicy.redeliverWhenUnresolved(Action.FAIL)).isFalse();
    assertThat(StripeEventPolicy.redeliverWhenUnresolved(Action.AWAIT_SETTLEMENT)).isFalse();
    assertThat(StripeEventPolicy.redeliverWhenUnresolved(Action.IGNORE)).isFalse();
  }
}
