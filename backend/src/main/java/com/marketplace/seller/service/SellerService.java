package com.marketplace.seller.service;

import com.marketplace.seller.dto.SellerRegistrationRequest;
import com.marketplace.seller.dto.SellerResponse;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface SellerService {

  SellerResponse register(UUID userId, SellerRegistrationRequest request);

  SellerResponse getByUserId(UUID userId);

  /** Public storefront lookup, keyed by the seller's own id rather than the owning user's id. */
  SellerResponse getById(UUID sellerId);

  Page<SellerResponse> findApproved(Pageable pageable);

  Page<SellerResponse> findAll(Pageable pageable);

  void approve(UUID sellerId);

  void suspend(UUID sellerId);
}
