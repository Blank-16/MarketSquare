package com.marketplace.payment.reconciliation;

import com.stripe.StripeClient;
import com.stripe.exception.StripeException;
import com.stripe.model.Charge;
import com.stripe.model.PaymentIntent;
import com.stripe.model.checkout.Session;
import com.stripe.param.checkout.SessionListParams;
import java.time.Instant;
import java.util.Iterator;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/** Reads sessions with their payment intent and latest charge in one request per page. */
@Component
@ConditionalOnProperty(name = "marketplace.stripe.reconciliation.enabled", havingValue = "true")
class StripeSdkSessionSource implements StripeSessionSource {

  private static final long PAGE_SIZE = 100;

  private final StripeClient stripeClient;

  StripeSdkSessionSource(StripeClient stripeClient) {
    this.stripeClient = stripeClient;
  }

  @Override
  public Iterable<StripeSessionSnapshot> sessionsCreatedBetween(Instant from, Instant to) {
    SessionListParams params =
        SessionListParams.builder()
            .setCreated(
                SessionListParams.Created.builder()
                    .setGte(from.getEpochSecond())
                    .setLt(to.getEpochSecond())
                    .build())
            .setLimit(PAGE_SIZE)
            .addExpand("data.payment_intent.latest_charge")
            .build();
    Iterable<Session> sessions;
    try {
      sessions = stripeClient.v1().checkout().sessions().list(params).autoPagingIterable();
    } catch (StripeException ex) {
      throw new IllegalStateException("could not list Stripe checkout sessions", ex);
    }
    return () -> {
      Iterator<Session> source = sessions.iterator();
      return new Iterator<>() {
        @Override
        public boolean hasNext() {
          return source.hasNext();
        }

        @Override
        public StripeSessionSnapshot next() {
          return toSnapshot(source.next());
        }
      };
    };
  }

  private static StripeSessionSnapshot toSnapshot(Session session) {
    PaymentIntent intent = session.getPaymentIntentObject();
    Charge charge = intent == null ? null : intent.getLatestChargeObject();
    return new StripeSessionSnapshot(
        session.getId(),
        orderIdOf(session),
        Instant.ofEpochSecond(session.getCreated()),
        session.getPaymentStatus(),
        session.getPaymentIntent(),
        charge == null ? null : charge.getAmountRefunded(),
        charge != null && Boolean.TRUE.equals(charge.getRefunded()),
        charge != null && Boolean.TRUE.equals(charge.getDisputed()));
  }

  private static UUID orderIdOf(Session session) {
    if (session.getMetadata() == null) {
      return null;
    }
    String raw = session.getMetadata().get("orderId");
    try {
      return raw == null ? null : UUID.fromString(raw);
    } catch (IllegalArgumentException ex) {
      return null;
    }
  }
}
