package com.marketplace.catalog.service;

import com.marketplace.catalog.dto.ProductRequest;
import com.marketplace.catalog.dto.ProductResponse;
import com.marketplace.catalog.dto.ProductUpdateRequest;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface ProductService {

  /**
   * Requires a Seller profile to exist for sellerId (any status — drafts are allowed pre-approval).
   */
  ProductResponse create(UUID sellerId, ProductRequest request);

  ProductResponse update(UUID productId, UUID sellerId, ProductUpdateRequest request);

  /** Requires the seller's store to be APPROVED; drafting doesn't, publishing does. */
  void publish(UUID productId, UUID sellerId);

  void archive(UUID productId, UUID sellerId);

  /**
   * requesterId may be null (unauthenticated). A DRAFT product is only visible to its own seller;
   * everyone else gets a 404.
   */
  ProductResponse getById(UUID productId, UUID requesterId);

  Page<ProductResponse> search(
      UUID sellerId,
      UUID categoryId,
      BigDecimal minPrice,
      BigDecimal maxPrice,
      String keyword,
      Pageable pageable);

  Page<ProductResponse> findBySeller(UUID sellerId, Pageable pageable);

  List<ProductResponse> findPopular(UUID categoryId, int limit);
}
