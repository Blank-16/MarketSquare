package com.marketplace.payment.service;

/** Result of applying a Stripe event to local records. */
public enum RecordOutcome {
  APPLIED,
  NO_CHANGE,
  /** No local payment matches the event yet; the sender should deliver it again. */
  UNRESOLVED
}
