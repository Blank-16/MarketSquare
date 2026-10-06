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
    assertThat(StripeEventPolicy.decide("charge.refunded", "paid")).isEqualTo(Action.IGNORE);
    assertThat(StripeEventPolicy.decide(null, "paid")).isEqualTo(Action.IGNORE);
  }

  @Test
  void theDispatchPassThroughForCompletedStillReachesTheCaptureHandler() {
    // The controller dispatches before the session is deserialised, so a missing status must not
    // be mistaken for an unsettled payment at that point.
    assertThat(StripeEventPolicy.decide(StripeEventPolicy.COMPLETED, null))
        .isEqualTo(Action.CAPTURE);
  }
}
