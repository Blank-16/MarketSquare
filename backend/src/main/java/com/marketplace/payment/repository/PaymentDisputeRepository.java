package com.marketplace.payment.repository;

import com.marketplace.payment.entity.PaymentDispute;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentDisputeRepository extends JpaRepository<PaymentDispute, UUID> {

  Optional<PaymentDispute> findByStripeDisputeId(String stripeDisputeId);
}
