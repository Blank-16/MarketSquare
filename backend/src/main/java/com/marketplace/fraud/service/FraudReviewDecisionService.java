package com.marketplace.fraud.service;

import com.marketplace.administration.audit.AdminActionContext;
import com.marketplace.administration.audit.AdminAuditAction;
import com.marketplace.administration.audit.AdminAuditRecorder;
import com.marketplace.common.config.RabbitConfig;
import com.marketplace.common.exception.ConflictException;
import com.marketplace.common.exception.ResourceNotFoundException;
import com.marketplace.common.outbox.DomainEventPublisher;
import com.marketplace.fraud.entity.FraudReview;
import com.marketplace.fraud.entity.FraudReviewStatus;
import com.marketplace.fraud.repository.FraudReviewRepository;
import com.marketplace.order.entity.Order;
import com.marketplace.order.entity.OrderStatus;
import com.marketplace.order.event.OrderStatusChanged;
import com.marketplace.order.repository.OrderRepository;
import com.marketplace.order.service.OrderInventoryRelease;
import com.marketplace.order.service.OrderInventoryReleaser;
import com.marketplace.payment.service.StripeCheckoutService;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class FraudReviewDecisionService implements FraudReviewLifecycle {

  private static final Logger log = LoggerFactory.getLogger(FraudReviewDecisionService.class);
  private static final String TARGET_TYPE = "FRAUD_REVIEW";

  private final FraudReviewRepository reviewRepository;
  private final OrderRepository orderRepository;
  private final OrderInventoryReleaser inventoryReleaser;
  private final StripeCheckoutService stripeCheckoutService;
  private final AdminAuditRecorder auditRecorder;
  private final DomainEventPublisher eventPublisher;
  private final Clock clock;
  private final TransactionTemplate transactionTemplate;

  public FraudReviewDecisionService(
      FraudReviewRepository reviewRepository,
      OrderRepository orderRepository,
      OrderInventoryReleaser inventoryReleaser,
      StripeCheckoutService stripeCheckoutService,
      AdminAuditRecorder auditRecorder,
      DomainEventPublisher eventPublisher,
      Clock clock,
      PlatformTransactionManager transactionManager) {
    this.reviewRepository = reviewRepository;
    this.orderRepository = orderRepository;
    this.inventoryReleaser = inventoryReleaser;
    this.stripeCheckoutService = stripeCheckoutService;
    this.auditRecorder = auditRecorder;
    this.eventPublisher = eventPublisher;
    this.clock = clock;
    this.transactionTemplate = new TransactionTemplate(transactionManager);
  }

  @Transactional
  public void approve(UUID reviewId, AdminActionContext context) {
    FraudReview review = requireReviewForUpdate(reviewId);
    if (review.getStatus() == FraudReviewStatus.APPROVED) {
      return;
    }
    requirePending(review);
    Order order = requireOrder(review.getOrderId());
    try {
      order.approveFraudReview();
      review.approve(context.actorUserId(), context.reason(), clock.instant());
    } catch (IllegalStateException | IllegalArgumentException exception) {
      throw new ConflictException("FRAUD_REVIEW_NOT_DECIDABLE", exception.getMessage());
    }
    auditRecorder.record(
        context,
        AdminAuditAction.FRAUD_REVIEW_APPROVED,
        TARGET_TYPE,
        reviewId.toString(),
        FraudReviewStatus.PENDING.name(),
        FraudReviewStatus.APPROVED.name());
  }

  public void reject(UUID reviewId, AdminActionContext context) {
    RejectionOutcome outcome =
        transactionTemplate.execute(status -> prepareRejection(reviewId, context));
    if (outcome == null || !outcome.refundRequired()) {
      return;
    }

    stripeCheckoutService.refund(outcome.orderId());
    try {
      inventoryReleaser.releaseAdmissionInventory(outcome.orderId(), outcome.inventoryReleases());
    } catch (RuntimeException exception) {
      log.error(
          "failed to release admission inventory after refunding rejected order {}; "
              + "database inventory is authoritative",
          outcome.orderId(),
          exception);
    }
    transactionTemplate.executeWithoutResult(status -> finalizeRefund(outcome.orderId()));
  }

  @Override
  @Transactional
  public void closeForOrderCancellation(UUID orderId) {
    reviewRepository
        .findByOrderIdForUpdate(orderId)
        .filter(review -> review.getStatus() == FraudReviewStatus.PENDING)
        .ifPresent(
            review ->
                review.cancel(
                    "Order was cancelled before the review was decided", clock.instant()));
  }

  private RejectionOutcome prepareRejection(UUID reviewId, AdminActionContext context) {
    FraudReview review = requireReviewForUpdate(reviewId);
    Order order = requireOrder(review.getOrderId());
    if (review.getStatus() == FraudReviewStatus.REJECTED) {
      if (order.getStatus() == OrderStatus.REFUNDED) {
        return RejectionOutcome.completed(order.getId());
      }
      if (order.getStatus() == OrderStatus.CANCELLED) {
        return RejectionOutcome.retryRefund(order.getId());
      }
    }
    requirePending(review);
    List<OrderInventoryRelease> releases;
    try {
      order.rejectFraudReview();
      review.reject(context.actorUserId(), context.reason(), clock.instant());
      releases = inventoryReleaser.releaseDatabaseInventory(order);
    } catch (IllegalStateException | IllegalArgumentException exception) {
      throw new ConflictException("FRAUD_REVIEW_NOT_DECIDABLE", exception.getMessage());
    }
    auditRecorder.record(
        context,
        AdminAuditAction.FRAUD_REVIEW_REJECTED,
        TARGET_TYPE,
        reviewId.toString(),
        FraudReviewStatus.PENDING.name(),
        FraudReviewStatus.REJECTED.name());
    publishStatusChanged(order);
    return new RejectionOutcome(order.getId(), releases, true);
  }

  private void finalizeRefund(UUID orderId) {
    Order order = requireOrder(orderId);
    if (order.getStatus() == OrderStatus.REFUNDED) {
      return;
    }
    if (order.getStatus() != OrderStatus.CANCELLED) {
      throw new ConflictException(
          "FRAUD_REFUND_STATE_CHANGED", "The rejected order is no longer awaiting its refund");
    }
    order.markRefunded();
    publishStatusChanged(order);
  }

  private FraudReview requireReviewForUpdate(UUID reviewId) {
    return reviewRepository
        .findByIdForUpdate(reviewId)
        .orElseThrow(
            () ->
                new ResourceNotFoundException(
                    "FRAUD_REVIEW_NOT_FOUND", "Fraud review does not exist"));
  }

  private Order requireOrder(UUID orderId) {
    return orderRepository
        .findById(orderId)
        .orElseThrow(
            () ->
                new ResourceNotFoundException(
                    "ORDER_NOT_FOUND", "Order " + orderId + " does not exist"));
  }

  private void requirePending(FraudReview review) {
    if (review.getStatus() != FraudReviewStatus.PENDING) {
      throw new ConflictException(
          "FRAUD_REVIEW_ALREADY_DECIDED", "The fraud review is no longer pending");
    }
  }

  private void publishStatusChanged(Order order) {
    eventPublisher.publish(
        RabbitConfig.ORDER_EXCHANGE,
        "order.status.changed",
        new OrderStatusChanged(order.getId(), order.getBuyerId(), order.getStatus().name()));
  }

  private record RejectionOutcome(
      UUID orderId, List<OrderInventoryRelease> inventoryReleases, boolean refundRequired) {

    private RejectionOutcome {
      inventoryReleases = List.copyOf(inventoryReleases);
    }

    private static RejectionOutcome completed(UUID orderId) {
      return new RejectionOutcome(orderId, List.of(), false);
    }

    private static RejectionOutcome retryRefund(UUID orderId) {
      return new RejectionOutcome(orderId, List.of(), true);
    }
  }
}
