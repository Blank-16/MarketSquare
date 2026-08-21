package com.marketplace.review.service;

import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.common.exception.ConflictException;
import com.marketplace.common.exception.ResourceNotFoundException;
import com.marketplace.common.web.PageableSupport;
import com.marketplace.order.entity.OrderItem;
import com.marketplace.order.entity.OrderStatus;
import com.marketplace.order.repository.OrderItemRepository;
import com.marketplace.review.dto.ReviewRequest;
import com.marketplace.review.dto.ReviewResponse;
import com.marketplace.review.entity.Review;
import com.marketplace.review.repository.ReviewRepository;
import com.marketplace.seller.repository.SellerRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReviewServiceImpl implements ReviewService {

  private static final int RATING_SCALE = 2;

  private final ReviewRepository reviewRepository;
  private final OrderItemRepository orderItemRepository;
  private final ProductRepository productRepository;
  private final SellerRepository sellerRepository;

  public ReviewServiceImpl(
      ReviewRepository reviewRepository,
      OrderItemRepository orderItemRepository,
      ProductRepository productRepository,
      SellerRepository sellerRepository) {
    this.reviewRepository = reviewRepository;
    this.orderItemRepository = orderItemRepository;
    this.productRepository = productRepository;
    this.sellerRepository = sellerRepository;
  }

  @Override
  @Transactional
  public ReviewResponse create(UUID buyerId, ReviewRequest request) {
    OrderItem eligibleItem = findEligibleOrderItem(buyerId, request.productId());
    Review review =
        new Review(
            request.productId(),
            buyerId,
            eligibleItem.getId(),
            request.rating(),
            request.comment());
    reviewRepository.save(review);
    recomputeSellerRating(request.productId());
    return toResponse(review);
  }

  @Override
  @Transactional(readOnly = true)
  public Page<ReviewResponse> findByProduct(UUID productId, Pageable pageable) {
    return reviewRepository
        .findByProductId(productId, PageableSupport.capped(pageable))
        .map(this::toResponse);
  }

  /**
   * A review is only allowed against a delivered order line the buyer has not already reviewed;
   * this is what backs the verified-purchase badge.
   */
  private OrderItem findEligibleOrderItem(UUID buyerId, UUID productId) {
    List<OrderItem> deliveredItems =
        orderItemRepository.findDeliveredItems(productId, buyerId, OrderStatus.DELIVERED);
    return deliveredItems.stream()
        .filter(item -> !reviewRepository.existsByOrderItemId(item.getId()))
        .findFirst()
        .orElseThrow(
            () ->
                new ConflictException(
                    "REVIEW_NOT_ELIGIBLE",
                    "You can only review a product after a delivered purchase, and only once per purchase"));
  }

  /**
   * Denormalized onto {@code sellers.average_rating} and recomputed on every new review rather than
   * aggregated live, since seller rating is read on every product-search results page and a stored
   * value avoids a join-and-average on that hot path.
   */
  private void recomputeSellerRating(UUID productId) {
    UUID sellerId =
        productRepository
            .findById(productId)
            .orElseThrow(
                () ->
                    new ResourceNotFoundException(
                        "PRODUCT_NOT_FOUND", "Product " + productId + " does not exist"))
            .getSellerId();
    sellerRepository
        .findById(sellerId)
        .ifPresent(
            seller -> {
              Double average = reviewRepository.findAverageRatingForSeller(sellerId);
              seller.setAverageRating(roundToTwoDecimals(average));
              sellerRepository.save(seller);
            });
  }

  private BigDecimal roundToTwoDecimals(Double average) {
    return average == null
        ? BigDecimal.ZERO
        : BigDecimal.valueOf(average).setScale(RATING_SCALE, RoundingMode.HALF_UP);
  }

  private ReviewResponse toResponse(Review review) {
    return new ReviewResponse(
        review.getId(),
        review.getProductId(),
        review.getRating(),
        review.getComment(),
        review.isVerifiedPurchase(),
        review.getCreatedAt());
  }
}
