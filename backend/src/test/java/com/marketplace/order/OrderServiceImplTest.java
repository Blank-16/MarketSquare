package com.marketplace.order;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.marketplace.account.service.AddressService;
import com.marketplace.cart.dto.CartLine;
import com.marketplace.cart.dto.CartResponse;
import com.marketplace.cart.service.CartService;
import com.marketplace.catalog.entity.Category;
import com.marketplace.catalog.entity.Product;
import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.catalog.repository.ProductVariantRepository;
import com.marketplace.catalog.service.InventoryReservationService;
import com.marketplace.common.exception.ConflictException;
import com.marketplace.common.exception.PaymentInitiationException;
import com.marketplace.common.outbox.DomainEventPublisher;
import com.marketplace.fraud.service.FraudReviewLifecycle;
import com.marketplace.order.repository.OrderRepository;
import com.marketplace.order.service.OrderServiceImpl;
import com.marketplace.payment.service.StripeCheckoutService;
import com.marketplace.seller.repository.SellerRepository;
import java.math.BigDecimal;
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
class OrderServiceImplTest {

  @Mock private OrderRepository orderRepository;
  @Mock private ProductRepository productRepository;
  @Mock private ProductVariantRepository productVariantRepository;
  @Mock private CartService cartService;
  @Mock private StripeCheckoutService stripeCheckoutService;
  @Mock private InventoryReservationService inventoryReservationService;
  @Mock private PlatformTransactionManager transactionManager;
  @Mock private AddressService addressService;
  @Mock private SellerRepository sellerRepository;
  @Mock private DomainEventPublisher eventPublisher;
  @Mock private FraudReviewLifecycle fraudReviewLifecycle;
  @Mock private TransactionStatus transactionStatus;

  private OrderServiceImpl orderService;

  private final UUID buyerId = UUID.randomUUID();

  @BeforeEach
  void setUp() {
    orderService =
        new OrderServiceImpl(
            orderRepository,
            productRepository,
            productVariantRepository,
            cartService,
            stripeCheckoutService,
            inventoryReservationService,
            addressService,
            sellerRepository,
            eventPublisher,
            fraudReviewLifecycle,
            transactionManager);
    // lenient(): the empty-cart test returns before any TransactionTemplate usage at all, so
    // this stub goes unexercised there — without lenient(), Mockito's strict stubbing would
    // fail that one test for an "unnecessary stub" that every other test in this class does use.
    lenient().when(transactionManager.getTransaction(any())).thenReturn(transactionStatus);
  }

  @Test
  void checkout_throwsConflict_whenCartIsEmpty() {
    when(cartService.getCart(buyerId)).thenReturn(new CartResponse(List.of(), BigDecimal.ZERO));

    assertThatThrownBy(() -> orderService.checkout(buyerId)).isInstanceOf(ConflictException.class);

    verify(inventoryReservationService, never()).reserve(any(), anyInt());
  }

  @Test
  void checkout_throwsConflict_whenRedisReservationFails() {
    UUID productId = UUID.randomUUID();
    CartLine line = new CartLine(productId, "Ceramic Mug", new BigDecimal("15.00"), 3);
    when(cartService.getCart(buyerId))
        .thenReturn(new CartResponse(List.of(line), new BigDecimal("45.00")));
    when(productRepository.findById(productId))
        .thenReturn(Optional.of(publishedProduct("Ceramic Mug", "15.00")));
    when(inventoryReservationService.reserve(productId, 3)).thenReturn(false);

    assertThatThrownBy(() -> orderService.checkout(buyerId)).isInstanceOf(ConflictException.class);

    // never reaches Postgres or Stripe at all — this is the whole point of gating on Redis first
    verify(productRepository, never()).decrementStock(any(), anyInt());
    verify(stripeCheckoutService, never()).createCheckoutSession(any(), any(), any());
  }

  @Test
  void checkout_releasesEarlierReservations_whenALaterLineFailsInTheSameCart() {
    UUID firstProductId = UUID.randomUUID();
    UUID secondProductId = UUID.randomUUID();
    CartLine firstLine = new CartLine(firstProductId, "Ceramic Mug", new BigDecimal("15.00"), 2);
    CartLine secondLine = new CartLine(secondProductId, "Linen Napkin", new BigDecimal("8.00"), 5);
    when(cartService.getCart(buyerId))
        .thenReturn(new CartResponse(List.of(firstLine, secondLine), new BigDecimal("70.00")));
    when(productRepository.findById(firstProductId))
        .thenReturn(Optional.of(publishedProduct("Ceramic Mug", "15.00")));
    when(productRepository.findById(secondProductId))
        .thenReturn(Optional.of(publishedProduct("Linen Napkin", "8.00")));
    when(inventoryReservationService.reserve(firstProductId, 2)).thenReturn(true);
    when(inventoryReservationService.reserve(secondProductId, 5)).thenReturn(false);

    assertThatThrownBy(() -> orderService.checkout(buyerId)).isInstanceOf(ConflictException.class);

    verify(inventoryReservationService).release(firstProductId, 2);
  }

  @Test
  void checkoutRequiresCartReviewWhenAnAuthoritativePriceChanged() {
    UUID productId = UUID.randomUUID();
    CartLine line = new CartLine(productId, "Ceramic Mug", new BigDecimal("15.00"), 1);
    when(cartService.getCart(buyerId))
        .thenReturn(new CartResponse(List.of(line), new BigDecimal("15.00")));
    when(productRepository.findById(productId))
        .thenReturn(Optional.of(publishedProduct("Ceramic Mug", "20.00")));

    assertThatThrownBy(() -> orderService.checkout(buyerId))
        .isInstanceOf(ConflictException.class)
        .hasMessageContaining("prices changed");

    verify(cartService).synchronizePrices(eq(buyerId), eq(List.of(line)), any());
    verify(inventoryReservationService, never()).reserve(any(), anyInt());
  }

  @Test
  void checkout_compensatesAndThrowsPaymentInitiationException_whenStripeFails() throws Exception {
    UUID productId = UUID.randomUUID();
    UUID sellerId = UUID.randomUUID();
    Category category = new Category("Home & Living", "home-living", null);
    Product product =
        new Product(sellerId, category, "Ceramic Mug", "desc", new BigDecimal("15.00"), 10);
    product.publish();

    com.marketplace.order.entity.Order savedOrder = new com.marketplace.order.entity.Order(buyerId);
    UUID orderId = UUID.randomUUID();
    java.lang.reflect.Field idField =
        com.marketplace.order.entity.Order.class.getDeclaredField("id");
    idField.setAccessible(true);
    idField.set(savedOrder, orderId);

    CartLine line = new CartLine(productId, "Ceramic Mug", new BigDecimal("15.00"), 1);
    when(cartService.getCart(buyerId))
        .thenReturn(new CartResponse(List.of(line), new BigDecimal("15.00")));
    when(inventoryReservationService.reserve(productId, 1)).thenReturn(true);
    when(productRepository.decrementStock(productId, 1)).thenReturn(1);
    when(productRepository.findById(productId)).thenReturn(Optional.of(product));
    when(orderRepository.save(any())).thenReturn(savedOrder);
    when(orderRepository.findById(orderId)).thenReturn(Optional.of(savedOrder));
    when(stripeCheckoutService.createCheckoutSession(any(), any(), any()))
        .thenThrow(new IllegalStateException("stripe is down"));

    assertThatThrownBy(() -> orderService.checkout(buyerId))
        .isInstanceOf(PaymentInitiationException.class);

    verify(inventoryReservationService, times(1)).releaseOnce(eq(productId), eq(1), eq(orderId));
  }

  private Product publishedProduct(String title, String price) {
    Product product =
        new Product(
            UUID.randomUUID(),
            new Category("Test", "test-" + UUID.randomUUID(), null),
            title,
            "description",
            new BigDecimal(price),
            100);
    product.publish();
    return product;
  }
}
