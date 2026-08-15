package com.marketplace.payment.controller;

import com.marketplace.common.config.RabbitConfig;
import com.marketplace.payment.entity.Payment;
import com.marketplace.payment.event.PaymentOutcomeEvent;
import com.marketplace.payment.repository.PaymentRepository;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.model.Event;
import com.stripe.model.checkout.Session;
import com.stripe.net.Webhook;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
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

    private static final String EVENT_CHECKOUT_COMPLETED = "checkout.session.completed";
    private static final String EVENT_CHECKOUT_ASYNC_FAILED = "checkout.session.async_payment_failed";
    private static final String EVENT_CHECKOUT_EXPIRED = "checkout.session.expired";

    private final PaymentRepository paymentRepository;
    private final RabbitTemplate rabbitTemplate;
    private final String webhookSecret;

    public PaymentWebhookController(
            PaymentRepository paymentRepository,
            RabbitTemplate rabbitTemplate,
            @Value("${marketplace.stripe.webhook-secret}") String webhookSecret) {
        this.paymentRepository = paymentRepository;
        this.rabbitTemplate = rabbitTemplate;
        this.webhookSecret = webhookSecret;
    }

    @PostMapping("/webhook")
    public ResponseEntity<Void> handleWebhook(
            @RequestBody String payload, @RequestHeader("Stripe-Signature") String signatureHeader) {
        Event event;
        try {
            event = Webhook.constructEvent(payload, signatureHeader, webhookSecret);
        } catch (SignatureVerificationException ex) {
            log.warn("rejected stripe webhook with invalid signature");
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).build();
        }

        switch (event.getType()) {
            case EVENT_CHECKOUT_COMPLETED -> handleCompleted(event);
            case EVENT_CHECKOUT_ASYNC_FAILED, EVENT_CHECKOUT_EXPIRED -> handleFailed(event);
            default -> log.debug("unhandled stripe event type: {}", event.getType());
        }
        return ResponseEntity.ok().build();
    }

    private void handleCompleted(Event event) {
        withSessionAndOrderId(event, (session, orderId) -> {
            paymentRepository.findByStripeSessionId(session.getId()).ifPresent(payment -> {
                payment.markCaptured();
                paymentRepository.save(payment);
            });
            rabbitTemplate.convertAndSend(
                    RabbitConfig.ORDER_EXCHANGE,
                    "order.payment.outcome",
                    PaymentOutcomeEvent.captured(orderId, session.getId()));
        });
    }

    private void handleFailed(Event event) {
        withSessionAndOrderId(event, (session, orderId) -> {
            paymentRepository.findByStripeSessionId(session.getId()).ifPresent(payment -> {
                payment.markFailed();
                paymentRepository.save(payment);
            });
            rabbitTemplate.convertAndSend(
                    RabbitConfig.ORDER_EXCHANGE,
                    "order.payment.outcome",
                    PaymentOutcomeEvent.failed(orderId, session.getId(), "Payment was not completed"));
        });
    }

    /**
     * Stripe's SDK silently returns an empty Optional from {@code getObject()} when the event's
     * {@code api_version} doesn't match the SDK's pinned version — with no exception and no log
     * line of its own. Left unguarded, that means a payment silently never confirms: no order
     * update, no error anywhere, nothing to alert on. This is the one place that failure mode
     * becomes visible instead of vanishing.
     */
    private void withSessionAndOrderId(Event event, java.util.function.BiConsumer<Session, UUID> action) {
        Optional<Session> session = event.getDataObjectDeserializer().getObject().map(obj -> (Session) obj);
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
            log.error("Stripe session {} has no usable orderId in metadata; ignoring event {}", session.get().getId(), event.getId());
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
