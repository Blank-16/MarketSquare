package com.marketplace.seller.repository;

import com.marketplace.seller.entity.Seller;
import com.marketplace.seller.entity.SellerStatus;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SellerRepository extends JpaRepository<Seller, UUID> {

  Optional<Seller> findByUserId(UUID userId);

  boolean existsByUserId(UUID userId);

  Page<Seller> findByStatus(SellerStatus status, Pageable pageable);
}
