package com.marketplace.payment.reconciliation;

/** What differs between Stripe and the local payment tables. */
public enum FindingType {
  /** Stripe took payment for one of our sessions and no local payment exists. */
  STRIPE_PAID_UNKNOWN_LOCALLY,
  /** Stripe took payment; the local payment is still CREATED or FAILED. */
  STRIPE_PAID_LOCAL_NOT_CAPTURED,
  /** The local payment is captured or refunded; the Stripe session is unpaid. */
  LOCAL_CAPTURED_STRIPE_NOT_PAID,
  PAYMENT_INTENT_MISMATCH,
  /** Stripe refunded the charge in full; the local payment is still CAPTURED. */
  STRIPE_REFUNDED_LOCAL_CAPTURED,
  REFUND_AMOUNT_MISMATCH,
  /** The charge is disputed at Stripe and no local dispute row exists. */
  DISPUTE_NOT_RECORDED,
  /** A captured or refunded local payment whose session Stripe did not return. */
  LOCAL_PAYMENT_NOT_AT_STRIPE
}
