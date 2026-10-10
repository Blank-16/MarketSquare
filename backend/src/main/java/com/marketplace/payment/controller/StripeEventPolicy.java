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
    RECORD_REFUND,
    RECORD_DISPUTE,
    IGNORE
  }

  static final String COMPLETED = "checkout.session.completed";
  static final String ASYNC_SUCCEEDED = "checkout.session.async_payment_succeeded";
  static final String ASYNC_FAILED = "checkout.session.async_payment_failed";
  static final String EXPIRED = "checkout.session.expired";
  static final String CHARGE_REFUNDED = "charge.refunded";
  static final String DISPUTE_CREATED = "charge.dispute.created";
  static final String DISPUTE_CLOSED = "charge.dispute.closed";

  private static final String UNPAID = "unpaid";

  private StripeEventPolicy() {}

  /**
   * Whether an event that cannot be matched to a local payment should be redelivered. Money has
   * moved in every case but a failure or expiry, which have nothing local to undo, so dropping
   * those events would hide a gap that only Stripe's delivery log would show.
   */
  static boolean redeliverWhenUnresolved(Action action) {
    return switch (action) {
      case CAPTURE, RECORD_REFUND, RECORD_DISPUTE -> true;
      case FAIL, AWAIT_SETTLEMENT, IGNORE -> false;
    };
  }

  static boolean closesDispute(String eventType) {
    return DISPUTE_CLOSED.equals(eventType);
  }

  static Action decide(String eventType, String sessionPaymentStatus) {
    if (eventType == null) {
      return Action.IGNORE;
    }
    return switch (eventType) {
      case COMPLETED ->
          UNPAID.equals(sessionPaymentStatus) ? Action.AWAIT_SETTLEMENT : Action.CAPTURE;
      case ASYNC_SUCCEEDED -> Action.CAPTURE;
      case ASYNC_FAILED, EXPIRED -> Action.FAIL;
      case CHARGE_REFUNDED -> Action.RECORD_REFUND;
      case DISPUTE_CREATED, DISPUTE_CLOSED -> Action.RECORD_DISPUTE;
      default -> Action.IGNORE;
    };
  }
}
