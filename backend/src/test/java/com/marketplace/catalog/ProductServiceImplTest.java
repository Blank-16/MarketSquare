package com.marketplace.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

import com.marketplace.catalog.dto.ProductRequest;
import com.marketplace.catalog.dto.ProductUpdateRequest;
import com.marketplace.catalog.entity.Category;
import com.marketplace.catalog.entity.Product;
import com.marketplace.catalog.repository.CategoryRepository;
import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.catalog.service.InventoryReservationService;
import com.marketplace.catalog.service.ProductServiceImpl;
import com.marketplace.common.exception.ConflictException;
import com.marketplace.common.exception.OwnershipViolationException;
import com.marketplace.common.exception.ResourceNotFoundException;
import com.marketplace.common.outbox.DomainEventPublisher;
import com.marketplace.seller.entity.Seller;
import com.marketplace.seller.repository.SellerRepository;
import java.lang.reflect.Field;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class ProductServiceImplTest {

  @Mock private ProductRepository productRepository;
  @Mock private CategoryRepository categoryRepository;
  @Mock private SellerRepository sellerRepository;
  @Mock private InventoryReservationService inventoryReservationService;
  @Mock private DomainEventPublisher eventPublisher;

  private ProductServiceImpl productService;

  private final UUID sellerId = UUID.randomUUID();
  private final UUID categoryId = UUID.randomUUID();
  private final Category category = new Category("Home & Living", "home-living", null);

  @BeforeEach
  void setUp() {
    productService =
        new ProductServiceImpl(
            productRepository,
            categoryRepository,
            sellerRepository,
            inventoryReservationService,
            eventPublisher);
  }

  @Test
  void create_throwsConflict_whenNoSellerProfileExists() {
    when(sellerRepository.findByUserId(sellerId)).thenReturn(Optional.empty());

    ProductRequest request =
        new ProductRequest(
            "Handwoven Basket",
            "Reed basket, hand-woven",
            new BigDecimal("29.99"),
            10,
            categoryId,
            List.of());

    assertThatThrownBy(() -> productService.create(sellerId, request))
        .isInstanceOf(ConflictException.class);
  }

  @Test
  void create_throwsConflict_whenSellerIsSuspended() {
    Seller suspendedSeller = new Seller(sellerId, "Suspended Store");
    suspendedSeller.suspend();
    when(sellerRepository.findByUserId(sellerId)).thenReturn(Optional.of(suspendedSeller));

    ProductRequest request =
        new ProductRequest(
            "Handwoven Basket",
            "Reed basket, hand-woven",
            new BigDecimal("29.99"),
            10,
            categoryId,
            List.of());

    assertThatThrownBy(() -> productService.create(sellerId, request))
        .isInstanceOf(ConflictException.class);
  }

  @Test
  void create_publishesProductCreatedEvent_whenSellerProfileExists() {
    Seller pendingSeller = new Seller(sellerId, "New Store");
    when(sellerRepository.findByUserId(sellerId)).thenReturn(Optional.of(pendingSeller));
    when(categoryRepository.findById(categoryId)).thenReturn(Optional.of(category));

    ProductRequest request =
        new ProductRequest(
            "Handwoven Basket",
            "Reed basket, hand-woven",
            new BigDecimal("29.99"),
            10,
            categoryId,
            List.of());

    var response = productService.create(sellerId, request);

    assertThat(response.title()).isEqualTo("Handwoven Basket");
    assertThat(response.status()).isEqualTo("DRAFT");
  }

  @Test
  void publish_throwsConflict_whenSellerIsNotApproved() throws Exception {
    UUID productId = UUID.randomUUID();
    Product product = new Product(sellerId, category, "Vase", "desc", new BigDecimal("10.00"), 5);
    setId(product, productId);

    Seller pendingSeller = new Seller(sellerId, "New Store");
    when(sellerRepository.findByUserId(sellerId)).thenReturn(Optional.of(pendingSeller));

    assertThatThrownBy(() -> productService.publish(productId, sellerId))
        .isInstanceOf(ConflictException.class);
  }

  @Test
  void update_throwsOwnershipViolation_whenSellerDoesNotOwnProduct() throws Exception {
    UUID productId = UUID.randomUUID();
    Product product =
        new Product(UUID.randomUUID(), category, "Vase", "desc", new BigDecimal("10.00"), 5);
    when(productRepository.findById(productId)).thenReturn(Optional.of(product));
    Seller seller = new Seller(sellerId, "Seller Store");
    setId(seller, sellerId);
    when(sellerRepository.findByUserId(sellerId)).thenReturn(Optional.of(seller));

    ProductUpdateRequest request =
        new ProductUpdateRequest("Vase v2", "desc", new BigDecimal("12.00"), 5, categoryId, null);

    assertThatThrownBy(() -> productService.update(productId, sellerId, request))
        .isInstanceOf(OwnershipViolationException.class);
  }

  @Test
  void getById_throwsResourceNotFound_whenProductMissing() {
    UUID productId = UUID.randomUUID();
    when(productRepository.findById(productId)).thenReturn(Optional.empty());

    assertThatThrownBy(() -> productService.getById(productId, null))
        .isInstanceOf(ResourceNotFoundException.class);
  }

  @Test
  void getById_hidesDraftProduct_fromNonOwner() {
    UUID productId = UUID.randomUUID();
    Product draft =
        new Product(sellerId, category, "Unreleased Mug", "desc", new BigDecimal("18.00"), 5);
    when(productRepository.findById(productId)).thenReturn(Optional.of(draft));

    UUID someoneElse = UUID.randomUUID();
    assertThatThrownBy(() -> productService.getById(productId, someoneElse))
        .isInstanceOf(ResourceNotFoundException.class);
  }

  @Test
  void getById_showsDraftProduct_toItsOwner() throws Exception {
    UUID productId = UUID.randomUUID();
    Product draft =
        new Product(sellerId, category, "Unreleased Mug", "desc", new BigDecimal("18.00"), 5);
    when(productRepository.findById(productId)).thenReturn(Optional.of(draft));
    Seller seller = new Seller(sellerId, "Seller Store");
    setId(seller, sellerId);
    when(sellerRepository.findByUserId(sellerId)).thenReturn(Optional.of(seller));

    var response = productService.getById(productId, sellerId);

    assertThat(response.title()).isEqualTo("Unreleased Mug");
  }

  @Test
  void getById_hidesArchivedProduct_fromPublicCallers() {
    UUID productId = UUID.randomUUID();
    Product archived =
        new Product(sellerId, category, "Old listing", "desc", new BigDecimal("18.00"), 5);
    archived.archive();
    when(productRepository.findById(productId)).thenReturn(Optional.of(archived));

    assertThatThrownBy(() -> productService.getById(productId, null))
        .isInstanceOf(ResourceNotFoundException.class);
  }

  @Test
  void getById_hidesPublishedProduct_whenSellerIsSuspended() throws Exception {
    UUID productId = UUID.randomUUID();
    Product product =
        new Product(sellerId, category, "Suspended listing", "desc", new BigDecimal("18.00"), 5);
    product.publish();
    Seller suspendedSeller = new Seller(UUID.randomUUID(), "Suspended Store");
    setId(suspendedSeller, sellerId);
    suspendedSeller.suspend();
    when(productRepository.findById(productId)).thenReturn(Optional.of(product));
    when(sellerRepository.findById(sellerId)).thenReturn(Optional.of(suspendedSeller));

    assertThatThrownBy(() -> productService.getById(productId, null))
        .isInstanceOf(ResourceNotFoundException.class);
  }

  /**
   * Product's id is normally assigned by the persistence provider; tests set it via reflection to
   * avoid a full JPA context.
   */
  private void setId(Product product, UUID id) throws Exception {
    Field field = Product.class.getDeclaredField("id");
    field.setAccessible(true);
    field.set(product, id);
  }

  private void setId(Seller seller, UUID id) throws Exception {
    Field field = Seller.class.getDeclaredField("id");
    field.setAccessible(true);
    field.set(seller, id);
  }
}
