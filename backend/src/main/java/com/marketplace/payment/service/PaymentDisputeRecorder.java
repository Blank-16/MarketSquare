package com.marketplace.payment.service;

import com.marketplace.payment.entity.Payment;
import com.marketplace.payment.entity.PaymentDispute;
import com.marketplace.payment.repository.PaymentDisputeRepository;
import com.marketplace.payment.repository.PaymentRepository;
import java.time.Clock;
import java.time.Instant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Keeps one local row per Stripe dispute so an open dispute and its evidence deadline are visible
 * in the reconciliation view. Creation and closure events may arrive in either order, and either
 * may be delivered more than once.
 */
@Service
public class PaymentDisputeRecorder {

  private static final Logger log = LoggerFactory.getLogger(PaymentDisputeRecorder.class);

  private final PaymentRepository paymentRepository;
  private final PaymentDisputeRepository disputeRepository;
  private final Clock clock;

  public PaymentDisputeRecorder(
      PaymentRepository paymentRepository,
      PaymentDisputeRepository disputeRepository,
      Clock clock) {
    this.paymentRepository = paymentRepository;
    this.disputeRepository = disputeRepository;
    this.clock = clock;
  }

  public RecordOutcome record(DisputeSnapshot snapshot) {
    Payment payment =
        paymentRepository.findByPaymentIntentId(snapshot.paymentIntentId()).orElse(null);
    if (payment == null) {
      return RecordOutcome.UNRESOLVED;
    }
    Instant now = Instant.now(clock);
    PaymentDispute existing =
        disputeRepository.findByStripeDisputeId(snapshot.stripeDisputeId()).orElse(null);
    if (existing == null) {
      disputeRepository.save(
          new PaymentDispute(
              payment.getId(),
              snapshot.stripeDisputeId(),
              snapshot.status(),
              snapshot.reason(),
              snapshot.amountMinor(),
              snapshot.currency(),
              snapshot.evidenceDueBy(),
              snapshot.closed() ? now : null));
      log.warn(
          "dispute {} {} for payment {} (order {})",
          snapshot.stripeDisputeId(),
          snapshot.closed() ? "closed as " + snapshot.status() : "opened",
          payment.getId(),
          payment.getOrderId());
      return RecordOutcome.APPLIED;
    }
    if (!existing.apply(snapshot.status(), snapshot.closed(), now)) {
      return RecordOutcome.NO_CHANGE;
    }
    disputeRepository.save(existing);
    log.warn(
        "dispute {} is now {} for payment {}",
        snapshot.stripeDisputeId(),
        snapshot.status(),
        payment.getId());
    return RecordOutcome.APPLIED;
  }
}
