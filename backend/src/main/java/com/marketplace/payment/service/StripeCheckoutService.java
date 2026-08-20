package com.marketplace.payment.service;

import java.math.BigDecimal;
import java.util.UUID;

public interface StripeCheckoutService {

  /**
   * Creates a Stripe Checkout Session for the given order; idempotency key is derived from orderId
   * so client retries never double-charge.
   */
  StripeCheckoutResult createCheckoutSession(UUID orderId, BigDecimal total, String description);

  void expireCheckoutSession(String sessionId);

  void refund(UUID orderId);
}
