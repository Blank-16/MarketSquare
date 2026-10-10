package com.marketplace.payment.controller;

import com.marketplace.common.config.RabbitConfig;
import com.marketplace.common.outbox.DomainEventPublisher;
import com.marketplace.payment.event.PaymentOutcomeEvent;
import com.marketplace.payment.repository.PaymentRepository;
import com.marketplace.payment.service.DisputeSnapshot;
import com.marketplace.payment.service.PaymentDisputeRecorder;
import com.marketplace.payment.service.PaymentRefundRecorder;
import com.marketplace.payment.service.RecordOutcome;
import com.stripe.StripeClient;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.model.Charge;
import com.stripe.model.Dispute;
import com.stripe.model.Event;
import com.stripe.model.checkout.Session;
import java.time.Instant;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.BiFunction;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Verifies and translates Stripe webhook deliveries into internal events. Deliberately does no
 * order-state mutation here: it acknowledges Stripe fast and lets the saga orchestrator, listening
 * on RabbitMQ, apply the state change and its compensations idempotently.
 */
@RestController
@RequestMapping("/api/v1/payments")
public class PaymentWebhookController {

  private static final Logger log = LoggerFactory.getLogger(PaymentWebhookController.class);

  private final PaymentRepository paymentRepository;
  private final DomainEventPublisher eventPublisher;
  private final StripeClient stripeClient;
  private final PaymentRefundRecorder refundRecorder;
  private final PaymentDisputeRecorder disputeRecorder;
  private final String webhookSecret;

  public PaymentWebhookController(
      PaymentRepository paymentRepository,
      DomainEventPublisher eventPublisher,
      StripeClient stripeClient,
      PaymentRefundRecorder refundRecorder,
      PaymentDisputeRecorder disputeRecorder,
      @Value("${marketplace.stripe.webhook-secret}") String webhookSecret) {
    this.paymentRepository = paymentRepository;
    this.eventPublisher = eventPublisher;
    this.stripeClient = stripeClient;
    this.refundRecorder = refundRecorder;
    this.disputeRecorder = disputeRecorder;
    this.webhookSecret = webhookSecret;
  }

  @PostMapping("/webhook")
  @Transactional
  public ResponseEntity<Void> handleWebhook(
      @RequestBody String payload, @RequestHeader("Stripe-Signature") String signatureHeader) {
    Event event;
    try {
      event = stripeClient.constructEvent(payload, signatureHeader, webhookSecret);
    } catch (SignatureVerificationException ex) {
      log.warn("rejected stripe webhook with invalid signature");
      return ResponseEntity.status(HttpStatus.BAD_REQUEST).build();
    }

    StripeEventPolicy.Action action = StripeEventPolicy.decide(event.getType(), null);
    RecordOutcome outcome =
        switch (action) {
          case CAPTURE, AWAIT_SETTLEMENT -> handleCompleted(event);
          case FAIL -> handleFailed(event);
          case RECORD_REFUND -> handleRefund(event);
          case RECORD_DISPUTE -> handleDispute(event);
          case IGNORE -> {
            log.debug("unhandled stripe event type: {}", event.getType());
            yield RecordOutcome.NO_CHANGE;
          }
        };
    if (outcome == RecordOutcome.UNRESOLVED) {
      log.warn(
          "stripe event {} ({}) could not be matched to a local payment; asking for redelivery",
          event.getId(),
          event.getType());
      return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).build();
    }
    return ResponseEntity.ok().build();
  }

  private RecordOutcome handleCompleted(Event event) {
    return withSessionAndOrderId(
        event,
        RecordOutcome.UNRESOLVED,
        (session, orderId) -> {
          if (StripeEventPolicy.decide(event.getType(), session.getPaymentStatus())
              != StripeEventPolicy.Action.CAPTURE) {
            log.info(
                "session {} is complete but funds have not settled; waiting for the async payment"
                    + " event",
                session.getId());
            return RecordOutcome.NO_CHANGE;
          }
          var payment = paymentRepository.findByStripeSessionId(session.getId()).orElse(null);
          if (payment == null) {
            return RecordOutcome.UNRESOLVED;
          }
          var presentment = session.getPresentmentDetails();
          boolean captured =
              payment.markCaptured(
                  session.getPaymentIntent(),
                  presentment == null
                      ? session.getAmountTotal()
                      : presentment.getPresentmentAmount(),
                  presentment == null
                      ? session.getCurrency()
                      : presentment.getPresentmentCurrency());
          if (!captured) {
            log.debug("ignored duplicate or out-of-order capture for session {}", session.getId());
            return RecordOutcome.NO_CHANGE;
          }
          paymentRepository.save(payment);
          eventPublisher.publish(
              RabbitConfig.ORDER_EXCHANGE,
              "order.payment.outcome",
              PaymentOutcomeEvent.captured(orderId, session.getId()));
          return RecordOutcome.APPLIED;
        });
  }

  private RecordOutcome handleFailed(Event event) {
    return withSessionAndOrderId(
        event,
        RecordOutcome.NO_CHANGE,
        (session, orderId) -> {
          var payment = paymentRepository.findByStripeSessionId(session.getId()).orElse(null);
          if (payment == null) {
            log.error("Stripe session {} has no local payment record", session.getId());
            return RecordOutcome.NO_CHANGE;
          }
          if (!payment.markFailed()) {
            log.debug("ignored duplicate or out-of-order failure for session {}", session.getId());
            return RecordOutcome.NO_CHANGE;
          }
          paymentRepository.save(payment);
          eventPublisher.publish(
              RabbitConfig.ORDER_EXCHANGE,
              "order.payment.outcome",
              PaymentOutcomeEvent.failed(orderId, session.getId(), "Payment was not completed"));
          return RecordOutcome.APPLIED;
        });
  }

  private RecordOutcome handleRefund(Event event) {
    Optional<Charge> charge =
        event
            .getDataObjectDeserializer()
            .getObject()
            .filter(Charge.class::isInstance)
            .map(Charge.class::cast);
    if (charge.isEmpty()) {
      logUndecodable(event);
      return RecordOutcome.UNRESOLVED;
    }
    String paymentIntentId = charge.get().getPaymentIntent();
    if (paymentIntentId == null) {
      log.warn("charge {} has no payment intent; not a checkout payment", charge.get().getId());
      return RecordOutcome.NO_CHANGE;
    }
    return refundRecorder.record(
        paymentIntentId,
        Objects.requireNonNullElse(charge.get().getAmountRefunded(), 0L),
        Boolean.TRUE.equals(charge.get().getRefunded()));
  }

  private RecordOutcome handleDispute(Event event) {
    Optional<Dispute> dispute =
        event
            .getDataObjectDeserializer()
            .getObject()
            .filter(Dispute.class::isInstance)
            .map(Dispute.class::cast);
    if (dispute.isEmpty()) {
      logUndecodable(event);
      return RecordOutcome.UNRESOLVED;
    }
    Dispute value = dispute.get();
    if (value.getPaymentIntent() == null) {
      log.warn("dispute {} has no payment intent; not a checkout payment", value.getId());
      return RecordOutcome.NO_CHANGE;
    }
    var evidence = value.getEvidenceDetails();
    Long dueBy = evidence == null ? null : evidence.getDueBy();
    return disputeRecorder.record(
        new DisputeSnapshot(
            value.getId(),
            value.getPaymentIntent(),
            value.getStatus(),
            value.getReason(),
            Objects.requireNonNullElse(value.getAmount(), 0L),
            value.getCurrency(),
            dueBy == null ? null : Instant.ofEpochSecond(dueBy),
            StripeEventPolicy.closesDispute(event.getType())));
  }

  /**
   * Resolves the session and order id of a checkout event. Events that cannot be decoded get {@code
   * whenUndecodable}: redelivery for events that move money, so a persistent SDK and webhook API
   * version mismatch shows up as failed deliveries instead of silently dropped payments.
   */
  private RecordOutcome withSessionAndOrderId(
      Event event, RecordOutcome whenUndecodable, BiFunction<Session, UUID, RecordOutcome> action) {
    Optional<Session> session =
        event.getDataObjectDeserializer().getObject().map(obj -> (Session) obj);
    if (session.isEmpty()) {
      logUndecodable(event);
      return whenUndecodable;
    }

    UUID orderId = extractOrderId(session.get());
    if (orderId == null) {
      log.error(
          "Stripe session {} has no usable orderId in metadata; ignoring event {}",
          session.get().getId(),
          event.getId());
      return RecordOutcome.NO_CHANGE;
    }

    return action.apply(session.get(), orderId);
  }

  private void logUndecodable(Event event) {
    log.error(
        "could not deserialize Stripe event {} (type={}); likely an API version mismatch "
            + "between this SDK and the webhook endpoint's configured version",
        event.getId(),
        event.getType());
  }

  private UUID extractOrderId(Session session) {
    Map<String, String> metadata = session.getMetadata();
    String rawOrderId = metadata == null ? null : metadata.get("orderId");
    if (rawOrderId == null) {
      return null;
    }
    try {
      return UUID.fromString(rawOrderId);
    } catch (IllegalArgumentException ex) {
      return null;
    }
  }
}
