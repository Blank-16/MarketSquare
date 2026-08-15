package com.marketplace.payment.service;

import com.marketplace.payment.entity.Payment;
import com.marketplace.payment.repository.PaymentRepository;
import com.stripe.exception.StripeException;
import com.stripe.model.checkout.Session;
import com.stripe.net.RequestOptions;
import com.stripe.param.checkout.SessionCreateParams;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class StripeCheckoutServiceImpl implements StripeCheckoutService {

    private static final long CENTS_PER_UNIT = 100L;

    private final PaymentRepository paymentRepository;
    private final String successUrlTemplate;
    private final String cancelUrlTemplate;

    public StripeCheckoutServiceImpl(
            PaymentRepository paymentRepository,
            @Value("${marketplace.stripe.success-url}") String successUrlTemplate,
            @Value("${marketplace.stripe.cancel-url}") String cancelUrlTemplate) {
        this.paymentRepository = paymentRepository;
        this.successUrlTemplate = successUrlTemplate;
        this.cancelUrlTemplate = cancelUrlTemplate;
    }

    @Override
    public StripeCheckoutResult createCheckoutSession(UUID orderId, BigDecimal total, String description) {
        RequestOptions options = RequestOptions.builder().setIdempotencyKey("order-" + orderId).build();

        SessionCreateParams params = SessionCreateParams.builder()
                .setMode(SessionCreateParams.Mode.PAYMENT)
                .setSuccessUrl(successUrlTemplate.replace("{orderId}", orderId.toString()))
                .setCancelUrl(cancelUrlTemplate.replace("{orderId}", orderId.toString()))
                .putMetadata("orderId", orderId.toString())
                .addLineItem(SessionCreateParams.LineItem.builder()
                        .setQuantity(1L)
                        .setPriceData(SessionCreateParams.LineItem.PriceData.builder()
                                .setCurrency("usd")
                                .setUnitAmount(toCents(total))
                                .setProductData(SessionCreateParams.LineItem.PriceData.ProductData.builder()
                                        .setName(description)
                                        .build())
                                .build())
                        .build())
                .build();

        try {
            Session session = Session.create(params, options);
            paymentRepository.save(new Payment(orderId, session.getId(), total));
            return new StripeCheckoutResult(session.getId(), session.getUrl());
        } catch (StripeException ex) {
            throw new IllegalStateException("Stripe checkout session creation failed for order " + orderId, ex);
        }
    }

    private long toCents(BigDecimal amount) {
        return amount.setScale(2, RoundingMode.HALF_UP).multiply(BigDecimal.valueOf(CENTS_PER_UNIT)).longValueExact();
    }
}
