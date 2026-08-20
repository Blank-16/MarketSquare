package com.marketplace.promotion.service;

import com.marketplace.common.exception.ConflictException;
import com.marketplace.promotion.entity.Promotion;
import com.marketplace.promotion.repository.PromotionRepository;
import java.math.BigDecimal;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PromotionService {

  private final PromotionRepository repository;

  public PromotionService(PromotionRepository repository) {
    this.repository = repository;
  }

  @Transactional(readOnly = true)
  public Discount apply(String code, BigDecimal subtotal) {
    if (code == null || code.isBlank()) {
      return new Discount(null, BigDecimal.ZERO);
    }
    Promotion promotion =
        repository
            .findByCodeIgnoreCase(code)
            .orElseThrow(
                () -> new ConflictException("COUPON_INVALID", "This coupon code is not valid"));
    if (!promotion.isEligible(subtotal, Instant.now())) {
      throw new ConflictException(
          "COUPON_NOT_ELIGIBLE", "This coupon is expired or its minimum spend is not met");
    }
    return new Discount(promotion.getCode(), promotion.discount(subtotal));
  }

  public record Discount(String code, BigDecimal amount) {}
}
