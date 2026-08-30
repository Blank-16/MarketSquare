package com.marketplace.fraud.repository;

import com.marketplace.fraud.entity.FraudReview;
import com.marketplace.fraud.entity.FraudReviewStatus;
import com.marketplace.order.entity.OrderStatus;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FraudReviewRepository extends JpaRepository<FraudReview, UUID> {

  boolean existsByOrderId(UUID orderId);

  Optional<FraudReview> findByOrderId(UUID orderId);

  Page<FraudReview> findByStatus(FraudReviewStatus status, Pageable pageable);

  @Query(
      """
      select review from FraudReview review, Order order
      where review.orderId = order.id
        and review.status = :reviewStatus
        and order.status = :orderStatus
      """)
  Page<FraudReview> findByReviewStatusAndOrderStatus(
      @Param("reviewStatus") FraudReviewStatus reviewStatus,
      @Param("orderStatus") OrderStatus orderStatus,
      Pageable pageable);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select review from FraudReview review where review.id = :reviewId")
  Optional<FraudReview> findByIdForUpdate(@Param("reviewId") UUID reviewId);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select review from FraudReview review where review.orderId = :orderId")
  Optional<FraudReview> findByOrderIdForUpdate(@Param("orderId") UUID orderId);
}
