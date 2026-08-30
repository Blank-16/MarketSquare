package com.marketplace.order.saga;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.marketplace.catalog.entity.Category;
import com.marketplace.catalog.entity.Product;
import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.catalog.repository.ProductVariantRepository;
import com.marketplace.catalog.service.InventoryReservationService;
import com.marketplace.common.outbox.DomainEventPublisher;
import com.marketplace.fraud.service.FraudAssessmentService;
import com.marketplace.order.entity.Order;
import com.marketplace.order.entity.OrderStatus;
import com.marketplace.order.repository.OrderRepository;
import com.marketplace.payment.event.PaymentOutcomeEvent;
import com.marketplace.payment.service.StripeCheckoutService;
import com.marketplace.seller.entity.Seller;
import com.marketplace.seller.repository.SellerRepository;
import java.lang.reflect.Field;
import java.math.BigDecimal;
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
class CheckoutSagaOrchestratorTest {

  @Mock private OrderRepository orderRepository;
  @Mock private ProductRepository productRepository;
  @Mock private ProductVariantRepository productVariantRepository;
  @Mock private SellerRepository sellerRepository;
  @Mock private InventoryReservationService inventoryReservationService;
  @Mock private DomainEventPublisher eventPublisher;
  @Mock private StripeCheckoutService stripeCheckoutService;
  @Mock private FraudAssessmentService fraudAssessmentService;
  @Mock private PlatformTransactionManager transactionManager;
  @Mock private TransactionStatus transactionStatus;

  private CheckoutSagaOrchestrator orchestrator;

  @BeforeEach
  void setUp() {
    orchestrator =
        new CheckoutSagaOrchestrator(
            orderRepository,
            productRepository,
            productVariantRepository,
            sellerRepository,
            inventoryReservationService,
            eventPublisher,
            stripeCheckoutService,
            fraudAssessmentService,
            transactionManager);
    lenient().when(transactionManager.getTransaction(any())).thenReturn(transactionStatus);
  }

  @Test
  void onPaymentOutcome_confirmsPendingOrder_andCreditsEachDistinctSellerOnce() throws Exception {
    UUID orderId = UUID.randomUUID();
    UUID buyerId = UUID.randomUUID();
    UUID sellerUserId = UUID.randomUUID();
    Order order = newOrderWithId(orderId, buyerId);
    Category category = new Category("Home & Living", "home-living", null);
    Product productA =
        new Product(sellerUserId, category, "Mug", "desc", new BigDecimal("10.00"), 5);
    Product productB =
        new Product(sellerUserId, category, "Bowl", "desc", new BigDecimal("12.00"), 5);
    order.addItem(UUID.randomUUID(), sellerUserId, productA.getPrice(), 1);
    order.addItem(UUID.randomUUID(), sellerUserId, productB.getPrice(), 1);

    when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
    Seller seller = new Seller(sellerUserId, "Store");
    when(sellerRepository.findById(sellerUserId)).thenReturn(Optional.of(seller));

    orchestrator.onPaymentOutcome(PaymentOutcomeEvent.captured(orderId, "cs_test_123"));

    // two order lines, same seller — credited exactly once, not twice
    verify(sellerRepository, org.mockito.Mockito.times(1)).save(seller);
    org.junit.jupiter.api.Assertions.assertEquals(1, seller.getTotalOrders());
    verify(fraudAssessmentService).assessCapturedOrder(order);
    verify(eventPublisher).publish(any(String.class), any(String.class), any(Object.class));
  }

  @Test
  void onPaymentOutcome_ignoresDuplicateCapturedDelivery_onAlreadyConfirmedOrder()
      throws Exception {
    UUID orderId = UUID.randomUUID();
    Order order = newOrderWithId(orderId, UUID.randomUUID());
    order.confirm();
    when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));

    orchestrator.onPaymentOutcome(PaymentOutcomeEvent.captured(orderId, "cs_test_123"));

    verify(eventPublisher, never())
        .publish(any(String.class), any(String.class), any(Object.class));
    verify(sellerRepository, never()).findById(any());
  }

  @Test
  void onPaymentOutcome_releasesRedisStock_onFailedPayment() throws Exception {
    UUID orderId = UUID.randomUUID();
    UUID productId = UUID.randomUUID();
    UUID sellerUserId = UUID.randomUUID();
    Order order = newOrderWithId(orderId, UUID.randomUUID());
    order.addItem(productId, sellerUserId, new BigDecimal("10.00"), 2);

    when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));
    when(productRepository.findById(productId)).thenReturn(Optional.empty());

    orchestrator.onPaymentOutcome(
        PaymentOutcomeEvent.failed(orderId, "cs_test_123", "card declined"));

    verify(inventoryReservationService).releaseOnce(productId, 2, orderId);
    verify(eventPublisher).publish(any(String.class), any(String.class), any(Object.class));
  }

  @Test
  void capturedPaymentForCancelledOrderIsRefunded() throws Exception {
    UUID orderId = UUID.randomUUID();
    Order order = newOrderWithId(orderId, UUID.randomUUID());
    order.cancel();
    when(orderRepository.findById(orderId)).thenReturn(Optional.of(order));

    orchestrator.onPaymentOutcome(PaymentOutcomeEvent.captured(orderId, "cs_test_late"));

    verify(stripeCheckoutService).refund(orderId);
    org.junit.jupiter.api.Assertions.assertEquals(OrderStatus.REFUNDED, order.getStatus());
    verify(eventPublisher).publish(any(String.class), any(String.class), any(Object.class));
  }

  private Order newOrderWithId(UUID orderId, UUID buyerId) throws Exception {
    Order order = new Order(buyerId);
    Field idField = Order.class.getDeclaredField("id");
    idField.setAccessible(true);
    idField.set(order, orderId);
    return order;
  }
}
