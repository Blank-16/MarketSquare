package com.marketplace.payment.service;

import com.marketplace.payment.entity.Payment;
import com.marketplace.payment.repository.PaymentRepository;
import com.stripe.StripeClient;
import com.stripe.exception.StripeException;
import com.stripe.model.Refund;
import com.stripe.model.checkout.Session;
import com.stripe.net.RequestOptions;
import com.stripe.param.RefundCreateParams;
import com.stripe.param.checkout.SessionCreateParams;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class StripeCheckoutServiceImpl implements StripeCheckoutService {

  private static final Logger log = LoggerFactory.getLogger(StripeCheckoutServiceImpl.class);
  private static final long CENTS_PER_UNIT = 100L;

  private final PaymentRepository paymentRepository;
  private final StripeClient stripeClient;
  private final String successUrlTemplate;
  private final String cancelUrlTemplate;
  private final boolean automaticTaxEnabled;

  public StripeCheckoutServiceImpl(
      PaymentRepository paymentRepository,
      StripeClient stripeClient,
      @Value("${marketplace.stripe.success-url}") String successUrlTemplate,
      @Value("${marketplace.stripe.cancel-url}") String cancelUrlTemplate,
      @Value("${marketplace.stripe.automatic-tax-enabled:false}") boolean automaticTaxEnabled) {
    this.paymentRepository = paymentRepository;
    this.stripeClient = stripeClient;
    this.successUrlTemplate = successUrlTemplate;
    this.cancelUrlTemplate = cancelUrlTemplate;
    this.automaticTaxEnabled = automaticTaxEnabled;
  }

  @Override
  public StripeCheckoutResult createCheckoutSession(
      UUID orderId, BigDecimal total, String description) {
    RequestOptions options = RequestOptions.builder().setIdempotencyKey("order-" + orderId).build();

    SessionCreateParams params =
        SessionCreateParams.builder()
            .setMode(SessionCreateParams.Mode.PAYMENT)
            .setAdaptivePricing(
                SessionCreateParams.AdaptivePricing.builder().setEnabled(true).build())
            .setAutomaticTax(
                SessionCreateParams.AutomaticTax.builder().setEnabled(automaticTaxEnabled).build())
            .setBillingAddressCollection(SessionCreateParams.BillingAddressCollection.REQUIRED)
            .setSuccessUrl(successUrlTemplate.replace("{orderId}", orderId.toString()))
            .setCancelUrl(cancelUrlTemplate.replace("{orderId}", orderId.toString()))
            .putMetadata("orderId", orderId.toString())
            .addLineItem(
                SessionCreateParams.LineItem.builder()
                    .setQuantity(1L)
                    .setPriceData(
                        SessionCreateParams.LineItem.PriceData.builder()
                            .setCurrency("usd")
                            .setUnitAmount(toCents(total))
                            .setProductData(
                                SessionCreateParams.LineItem.PriceData.ProductData.builder()
                                    .setName(description)
                                    .build())
                            .build())
                    .build())
            .build();

    try {
      Session session = stripeClient.v1().checkout().sessions().create(params, options);
      try {
        paymentRepository.save(new Payment(orderId, session.getId(), total));
      } catch (RuntimeException persistenceFailure) {
        try {
          stripeClient.v1().checkout().sessions().expire(session.getId());
        } catch (StripeException expirationFailure) {
          persistenceFailure.addSuppressed(expirationFailure);
          log.error(
              "failed to expire Stripe session {} after payment persistence failed",
              session.getId(),
              expirationFailure);
        }
        throw persistenceFailure;
      }
      return new StripeCheckoutResult(session.getId(), session.getUrl());
    } catch (StripeException ex) {
      throw new IllegalStateException(
          "Stripe checkout session creation failed for order " + orderId, ex);
    }
  }

  @Override
  public void expireCheckoutSession(String sessionId) {
    try {
      stripeClient.v1().checkout().sessions().expire(sessionId);
    } catch (StripeException ex) {
      throw new IllegalStateException("Stripe checkout session expiration failed", ex);
    }
  }

  @Override
  public void refund(UUID orderId) {
    Payment payment =
        paymentRepository
            .findByOrderId(orderId)
            .orElseThrow(() -> new IllegalStateException("No payment exists for order " + orderId));
    if (payment.getStatus() == com.marketplace.payment.entity.PaymentStatus.REFUNDED) {
      return;
    }
    if (payment.getStatus() != com.marketplace.payment.entity.PaymentStatus.CAPTURED) {
      throw new IllegalStateException("Only a captured payment can be refunded");
    }
    try {
      String paymentIntentId = payment.getPaymentIntentId();
      if (paymentIntentId == null) {
        paymentIntentId =
            stripeClient
                .v1()
                .checkout()
                .sessions()
                .retrieve(payment.getStripeSessionId())
                .getPaymentIntent();
      }
      RefundCreateParams params =
          RefundCreateParams.builder().setPaymentIntent(paymentIntentId).build();
      RequestOptions options =
          RequestOptions.builder().setIdempotencyKey("refund-order-" + orderId).build();
      Refund refund = stripeClient.v1().refunds().create(params, options);
      payment.markRefunded(refund.getId());
      paymentRepository.save(payment);
    } catch (StripeException ex) {
      throw new IllegalStateException("Stripe refund failed for order " + orderId, ex);
    }
  }

  private long toCents(BigDecimal amount) {
    return amount
        .setScale(2, RoundingMode.HALF_UP)
        .multiply(BigDecimal.valueOf(CENTS_PER_UNIT))
        .longValueExact();
  }
}
