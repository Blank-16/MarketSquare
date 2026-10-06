package com.marketplace.payment.controller;

/**
 * Decides what a Stripe checkout event means for a local payment. Kept free of Stripe types so the
 * decision table can be tested directly.
 *
 * <p>Delayed-settlement methods (bank debits, some redirects) finish a session as {@code completed}
 * while the session is still {@code unpaid}; the money arrives, or fails, in a later event.
 * Treating the first event as a capture would release goods before funds exist, and the later
 * failure event could not undo it.
 */
final class StripeEventPolicy {

  enum Action {
    CAPTURE,
    FAIL,
    AWAIT_SETTLEMENT,
    IGNORE
  }

  static final String COMPLETED = "checkout.session.completed";
  static final String ASYNC_SUCCEEDED = "checkout.session.async_payment_succeeded";
  static final String ASYNC_FAILED = "checkout.session.async_payment_failed";
  static final String EXPIRED = "checkout.session.expired";

  private static final String UNPAID = "unpaid";

  private StripeEventPolicy() {}

  static Action decide(String eventType, String sessionPaymentStatus) {
    if (eventType == null) {
      return Action.IGNORE;
    }
    return switch (eventType) {
      case COMPLETED ->
          UNPAID.equals(sessionPaymentStatus) ? Action.AWAIT_SETTLEMENT : Action.CAPTURE;
      case ASYNC_SUCCEEDED -> Action.CAPTURE;
      case ASYNC_FAILED, EXPIRED -> Action.FAIL;
      default -> Action.IGNORE;
    };
  }
}
