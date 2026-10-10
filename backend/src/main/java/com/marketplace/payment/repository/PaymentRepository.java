package com.marketplace.payment.repository;

import com.marketplace.payment.entity.Payment;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentRepository extends JpaRepository<Payment, UUID> {

  Optional<Payment> findByStripeSessionId(String stripeSessionId);

  Optional<Payment> findByOrderId(UUID orderId);

  Optional<Payment> findByPaymentIntentId(String paymentIntentId);
}
