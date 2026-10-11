package com.marketplace.payment.reconciliation;

import java.time.Instant;

/** Lists Stripe checkout sessions created in a window, following pagination to the end. */
public interface StripeSessionSource {

  Iterable<StripeSessionSnapshot> sessionsCreatedBetween(Instant from, Instant to);
}
