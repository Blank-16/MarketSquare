package com.marketplace.fraud.service;

import com.marketplace.auth.entity.User;
import com.marketplace.auth.repository.UserRepository;
import com.marketplace.common.web.PageableSupport;
import com.marketplace.fraud.dto.FraudReviewResponse;
import com.marketplace.fraud.dto.FraudSignalResponse;
import com.marketplace.fraud.entity.FraudReview;
import com.marketplace.fraud.entity.FraudReviewSignal;
import com.marketplace.fraud.entity.FraudReviewStatus;
import com.marketplace.fraud.repository.FraudReviewRepository;
import com.marketplace.fraud.repository.FraudReviewSignalRepository;
import com.marketplace.order.entity.Order;
import com.marketplace.order.entity.OrderStatus;
import com.marketplace.order.repository.OrderRepository;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class FraudReviewQueryService {

  private final FraudReviewRepository reviewRepository;
  private final FraudReviewSignalRepository signalRepository;
  private final OrderRepository orderRepository;
  private final UserRepository userRepository;

  public FraudReviewQueryService(
      FraudReviewRepository reviewRepository,
      FraudReviewSignalRepository signalRepository,
      OrderRepository orderRepository,
      UserRepository userRepository) {
    this.reviewRepository = reviewRepository;
    this.signalRepository = signalRepository;
    this.orderRepository = orderRepository;
    this.userRepository = userRepository;
  }

  @Transactional(readOnly = true)
  public Page<FraudReviewResponse> find(FraudReviewStatus status, Pageable pageable) {
    Pageable safePageable = safePageable(pageable);
    return hydrate(reviewRepository.findByStatus(status, safePageable), safePageable);
  }

  @Transactional(readOnly = true)
  public Page<FraudReviewResponse> findRefundRetries(Pageable pageable) {
    Pageable safePageable = safePageable(pageable);
    Page<FraudReview> reviews =
        reviewRepository.findByReviewStatusAndOrderStatus(
            FraudReviewStatus.REJECTED, OrderStatus.CANCELLED, safePageable);
    return hydrate(reviews, safePageable);
  }

  private Page<FraudReviewResponse> hydrate(Page<FraudReview> reviews, Pageable safePageable) {
    if (reviews.isEmpty()) {
      return new PageImpl<>(List.of(), safePageable, 0);
    }

    List<UUID> reviewIds = reviews.stream().map(FraudReview::getId).toList();
    Map<UUID, List<FraudReviewSignal>> signalsByReview =
        signalRepository.findByReviewIdIn(reviewIds).stream()
            .collect(Collectors.groupingBy(FraudReviewSignal::getReviewId));
    Map<UUID, Order> ordersById =
        orderRepository.findAllById(reviews.stream().map(FraudReview::getOrderId).toList()).stream()
            .collect(Collectors.toMap(Order::getId, Function.identity()));
    Map<UUID, User> buyersById =
        userRepository
            .findAllById(ordersById.values().stream().map(Order::getBuyerId).toList())
            .stream()
            .collect(Collectors.toMap(User::getId, Function.identity()));

    return reviews.map(
        review ->
            toResponse(
                review,
                requireOrder(ordersById, review.getOrderId()),
                signalsByReview.getOrDefault(review.getId(), Collections.emptyList()),
                buyersById));
  }

  private FraudReviewResponse toResponse(
      FraudReview review,
      Order order,
      List<FraudReviewSignal> signals,
      Map<UUID, User> buyersById) {
    User buyer = buyersById.get(order.getBuyerId());
    if (buyer == null) {
      throw new IllegalStateException("Fraud review references a missing buyer");
    }
    return new FraudReviewResponse(
        review.getId(),
        review.getOrderId(),
        order.getStatus().name(),
        review.getStatus().name(),
        review.getRiskScore(),
        review.getPolicyVersion(),
        signals.stream()
            .map(
                signal ->
                    new FraudSignalResponse(
                        signal.getSignalCode(), signal.getPoints(), signal.getEvidence()))
            .toList(),
        order.getTotal(),
        order.getCurrency(),
        order.getShippingMethod() == null ? null : order.getShippingMethod().name(),
        buyer.getUsername(),
        order.getCreatedAt(),
        review.getReviewedBy(),
        review.getDecisionReason(),
        review.getReviewedAt(),
        review.getCreatedAt());
  }

  private Pageable safePageable(Pageable pageable) {
    return PageableSupport.restrictedSort(
        pageable,
        Set.of("riskScore", "createdAt", "reviewedAt"),
        Sort.by(Sort.Direction.DESC, "createdAt"));
  }

  private Order requireOrder(Map<UUID, Order> ordersById, UUID orderId) {
    Order order = ordersById.get(orderId);
    if (order == null) {
      throw new IllegalStateException("Fraud review references a missing order");
    }
    return order;
  }
}
