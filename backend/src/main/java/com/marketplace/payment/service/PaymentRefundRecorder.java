package com.marketplace.payment.service;

import com.marketplace.payment.entity.Payment;
import com.marketplace.payment.entity.PaymentStatus;
import com.marketplace.payment.repository.PaymentRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Records refund totals reported by Stripe, whether the platform or someone in the Stripe dashboard
 * issued the refund. It changes the payment only; an order that disagrees with a fully refunded
 * payment appears in the reconciliation view for a person to resolve.
 */
@Service
public class PaymentRefundRecorder {

  private static final Logger log = LoggerFactory.getLogger(PaymentRefundRecorder.class);

  private final PaymentRepository paymentRepository;

  public PaymentRefundRecorder(PaymentRepository paymentRepository) {
    this.paymentRepository = paymentRepository;
  }

  public RecordOutcome record(
      String paymentIntentId, long totalRefundedMinor, boolean fullyRefunded) {
    Payment payment = paymentRepository.findByPaymentIntentId(paymentIntentId).orElse(null);
    if (payment == null) {
      return RecordOutcome.UNRESOLVED;
    }
    PaymentStatus before = payment.getStatus();
    if (!payment.recordRefund(totalRefundedMinor, fullyRefunded)) {
      return RecordOutcome.NO_CHANGE;
    }
    paymentRepository.save(payment);
    if (before != payment.getStatus()) {
      log.warn(
          "payment {} for order {} was refunded in full at Stripe; check the order state",
          payment.getId(),
          payment.getOrderId());
    } else {
      log.info(
          "payment {} has {} minor units refunded at Stripe",
          payment.getId(),
          payment.getRefundedMinor());
    }
    return RecordOutcome.APPLIED;
  }
}
