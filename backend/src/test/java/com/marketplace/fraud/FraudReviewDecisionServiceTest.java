package com.marketplace.fraud;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.marketplace.administration.audit.AdminActionContext;
import com.marketplace.administration.audit.AdminAuditRecorder;
import com.marketplace.administration.audit.AdminRequestMetadata;
import com.marketplace.common.outbox.DomainEventPublisher;
import com.marketplace.fraud.entity.FraudReview;
import com.marketplace.fraud.entity.FraudReviewStatus;
import com.marketplace.fraud.repository.FraudReviewRepository;
import com.marketplace.fraud.service.FraudReviewDecisionService;
import com.marketplace.order.entity.Order;
import com.marketplace.order.entity.OrderStatus;
import com.marketplace.order.repository.OrderRepository;
import com.marketplace.order.service.OrderInventoryRelease;
import com.marketplace.order.service.OrderInventoryReleaser;
import com.marketplace.payment.service.StripeCheckoutService;
import java.lang.reflect.Field;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionStatus;

@ExtendWith(MockitoExtension.class)
class FraudReviewDecisionServiceTest {

  private static final Instant NOW = Instant.parse("2026-08-24T12:00:00Z");

  @Mock private FraudReviewRepository reviewRepository;
  @Mock private OrderRepository orderRepository;
  @Mock private OrderInventoryReleaser inventoryReleaser;
  @Mock private StripeCheckoutService stripeCheckoutService;
  @Mock private AdminAuditRecorder auditRecorder;
  @Mock private DomainEventPublisher eventPublisher;
  @Mock private PlatformTransactionManager transactionManager;
  @Mock private TransactionStatus transactionStatus;

  private FraudReviewDecisionService service;

  @BeforeEach
  void setUp() {
    lenient().when(transactionManager.getTransaction(any())).thenReturn(transactionStatus);
    service =
        new FraudReviewDecisionService(
            reviewRepository,
            orderRepository,
            inventoryReleaser,
            stripeCheckoutService,
            auditRecorder,
            eventPublisher,
            Clock.fixed(NOW, ZoneOffset.UTC),
            transactionManager);
  }

  @Test
  void approvalReleasesTheHoldAndRecordsTheReviewer() throws Exception {
    TestReview fixture = pendingReview();
    stubFixture(fixture);

    service.approve(fixture.reviewId(), context());

    assertThat(fixture.order().isFulfillmentOnHold()).isFalse();
    assertThat(fixture.review().getStatus()).isEqualTo(FraudReviewStatus.APPROVED);
    verify(auditRecorder).record(any(), any(), any(), any(), any(), any());
  }

  @Test
  void rejectionReleasesInventoryAndCompletesAnIdempotentRefund() throws Exception {
    TestReview fixture = pendingReview();
    stubFixture(fixture);
    List<OrderInventoryRelease> releases = List.of(new OrderInventoryRelease(UUID.randomUUID(), 2));
    when(inventoryReleaser.releaseDatabaseInventory(fixture.order())).thenReturn(releases);

    service.reject(fixture.reviewId(), context());

    assertThat(fixture.review().getStatus()).isEqualTo(FraudReviewStatus.REJECTED);
    assertThat(fixture.order().getStatus()).isEqualTo(OrderStatus.REFUNDED);
    verify(inventoryReleaser).releaseAdmissionInventory(fixture.order().getId(), releases);
    verify(stripeCheckoutService).refund(fixture.order().getId());
    verify(eventPublisher, org.mockito.Mockito.times(2)).publish(any(), any(), any());
  }

  @Test
  void refundFailureLeavesACancelledOrderAvailableForOperationsRetry() throws Exception {
    TestReview fixture = pendingReview();
    stubFixture(fixture);
    when(inventoryReleaser.releaseDatabaseInventory(fixture.order())).thenReturn(List.of());
    org.mockito.Mockito.doThrow(new IllegalStateException("Stripe unavailable"))
        .when(stripeCheckoutService)
        .refund(fixture.order().getId());

    assertThatThrownBy(() -> service.reject(fixture.reviewId(), context()))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("Stripe unavailable");

    assertThat(fixture.review().getStatus()).isEqualTo(FraudReviewStatus.REJECTED);
    assertThat(fixture.order().getStatus()).isEqualTo(OrderStatus.CANCELLED);
  }

  @Test
  void admissionInventoryFailureCannotPreventThePaymentRefund() throws Exception {
    TestReview fixture = pendingReview();
    stubFixture(fixture);
    List<OrderInventoryRelease> releases = List.of(new OrderInventoryRelease(UUID.randomUUID(), 2));
    when(inventoryReleaser.releaseDatabaseInventory(fixture.order())).thenReturn(releases);
    org.mockito.Mockito.doThrow(new IllegalStateException("Redis unavailable"))
        .when(inventoryReleaser)
        .releaseAdmissionInventory(fixture.order().getId(), releases);

    service.reject(fixture.reviewId(), context());

    verify(stripeCheckoutService).refund(fixture.order().getId());
    assertThat(fixture.order().getStatus()).isEqualTo(OrderStatus.REFUNDED);
  }

  private void stubFixture(TestReview fixture) {
    when(reviewRepository.findByIdForUpdate(fixture.reviewId()))
        .thenReturn(Optional.of(fixture.review()));
    when(orderRepository.findById(fixture.order().getId()))
        .thenReturn(Optional.of(fixture.order()));
  }

  private TestReview pendingReview() throws Exception {
    UUID orderId = UUID.randomUUID();
    UUID reviewId = UUID.randomUUID();
    Order order = new Order(UUID.randomUUID());
    setId(order, orderId);
    order.confirm();
    order.placeFulfillmentHold();
    FraudReview review = new FraudReview(orderId, "rules-v1", 65);
    setId(review, reviewId);
    return new TestReview(reviewId, review, order);
  }

  private AdminActionContext context() {
    return new AdminActionContext(
        UUID.randomUUID(),
        "Reviewed order and buyer history",
        new AdminRequestMetadata("correlation", "127.0.0.1", "test-agent"));
  }

  private void setId(Object target, UUID id) throws Exception {
    Field field = target.getClass().getDeclaredField("id");
    field.setAccessible(true);
    field.set(target, id);
  }

  private record TestReview(UUID reviewId, FraudReview review, Order order) {}
}
