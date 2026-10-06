package com.marketplace.payment.controller;

import com.marketplace.common.config.RabbitConfig;
import com.marketplace.common.outbox.DomainEventPublisher;
import com.marketplace.payment.event.PaymentOutcomeEvent;
import com.marketplace.payment.repository.PaymentRepository;
import com.stripe.StripeClient;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.model.Event;
import com.stripe.model.checkout.Session;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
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
  private final String webhookSecret;

  public PaymentWebhookController(
      PaymentRepository paymentRepository,
      DomainEventPublisher eventPublisher,
      StripeClient stripeClient,
      @Value("${marketplace.stripe.webhook-secret}") String webhookSecret) {
    this.paymentRepository = paymentRepository;
    this.eventPublisher = eventPublisher;
    this.stripeClient = stripeClient;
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

    switch (StripeEventPolicy.decide(event.getType(), null)) {
      case CAPTURE, AWAIT_SETTLEMENT -> handleCompleted(event);
      case FAIL -> handleFailed(event);
      case IGNORE -> log.debug("unhandled stripe event type: {}", event.getType());
    }
    return ResponseEntity.ok().build();
  }

  private void handleCompleted(Event event) {
    withSessionAndOrderId(
        event,
        (session, orderId) -> {
          if (StripeEventPolicy.decide(event.getType(), session.getPaymentStatus())
              != StripeEventPolicy.Action.CAPTURE) {
            log.info(
                "session {} is complete but funds have not settled; waiting for the async payment"
                    + " event",
                session.getId());
            return;
          }
          var payment = paymentRepository.findByStripeSessionId(session.getId()).orElse(null);
          if (payment == null) {
            log.error("Stripe session {} has no local payment record", session.getId());
            return;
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
            return;
          }
          paymentRepository.save(payment);
          eventPublisher.publish(
              RabbitConfig.ORDER_EXCHANGE,
              "order.payment.outcome",
              PaymentOutcomeEvent.captured(orderId, session.getId()));
        });
  }

  private void handleFailed(Event event) {
    withSessionAndOrderId(
        event,
        (session, orderId) -> {
          var payment = paymentRepository.findByStripeSessionId(session.getId()).orElse(null);
          if (payment == null) {
            log.error("Stripe session {} has no local payment record", session.getId());
            return;
          }
          if (!payment.markFailed()) {
            log.debug("ignored duplicate or out-of-order failure for session {}", session.getId());
            return;
          }
          paymentRepository.save(payment);
          eventPublisher.publish(
              RabbitConfig.ORDER_EXCHANGE,
              "order.payment.outcome",
              PaymentOutcomeEvent.failed(orderId, session.getId(), "Payment was not completed"));
        });
  }

  /** Logs deserialization failures, including webhook and SDK API-version mismatches. */
  private void withSessionAndOrderId(
      Event event, java.util.function.BiConsumer<Session, UUID> action) {
    Optional<Session> session =
        event.getDataObjectDeserializer().getObject().map(obj -> (Session) obj);
    if (session.isEmpty()) {
      log.error(
          "could not deserialize Stripe event {} (type={}); likely an API version mismatch "
              + "between this SDK and the webhook endpoint's configured version",
          event.getId(),
          event.getType());
      return;
    }

    UUID orderId = extractOrderId(session.get());
    if (orderId == null) {
      log.error(
          "Stripe session {} has no usable orderId in metadata; ignoring event {}",
          session.get().getId(),
          event.getId());
      return;
    }

    action.accept(session.get(), orderId);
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
