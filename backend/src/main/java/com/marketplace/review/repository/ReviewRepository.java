package com.marketplace.review.repository;

import com.marketplace.review.entity.Review;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReviewRepository extends JpaRepository<Review, UUID> {

  Page<Review> findByProductId(UUID productId, Pageable pageable);

  boolean existsByOrderItemId(UUID orderItemId);

  /**
   * Theta-join across two entities with no JPA relationship between them (Review only stores a raw
   * productId) — deliberate: a real @ManyToOne here would pull the full Product graph into every
   * review query for a field only this one aggregate needs.
   */
  @Query(
      "select avg(r.rating) from Review r, Product p "
          + "where r.productId = p.id and p.sellerId = :sellerId "
          + "and r.moderationStatus = com.marketplace.review.entity.ModerationStatus.APPROVED")
  Double findAverageRatingForSeller(@Param("sellerId") UUID sellerId);
}
