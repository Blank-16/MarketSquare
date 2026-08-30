package com.marketplace.fraud.repository;

import com.marketplace.fraud.entity.FraudReviewSignal;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FraudReviewSignalRepository extends JpaRepository<FraudReviewSignal, UUID> {

  List<FraudReviewSignal> findByReviewIdIn(Collection<UUID> reviewIds);
}
