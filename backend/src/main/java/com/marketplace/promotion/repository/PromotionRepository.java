package com.marketplace.promotion.repository;

import com.marketplace.promotion.entity.Promotion;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PromotionRepository extends JpaRepository<Promotion, UUID> {

  Optional<Promotion> findByCodeIgnoreCase(String code);
}
