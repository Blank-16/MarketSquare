package com.marketplace.seller.repository;

import com.marketplace.seller.entity.Seller;
import com.marketplace.seller.entity.SellerStatus;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SellerRepository extends JpaRepository<Seller, UUID> {

  Optional<Seller> findByUserId(UUID userId);

  boolean existsByUserId(UUID userId);

  Page<Seller> findByStatus(SellerStatus status, Pageable pageable);

  /**
   * Increments the counter in the database so concurrent confirmations for a busy seller do not
   * collide on the optimistic lock. The version bump keeps stale profile edits from overwriting it.
   */
  @Modifying
  @Query(
      "update Seller s set s.totalOrders = s.totalOrders + 1, s.version = s.version + 1 "
          + "where s.id = :sellerId")
  int incrementCompletedOrders(@Param("sellerId") UUID sellerId);
}
