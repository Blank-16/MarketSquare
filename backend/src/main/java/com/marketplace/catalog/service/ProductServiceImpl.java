package com.marketplace.catalog.service;

import com.marketplace.catalog.dto.ProductRequest;
import com.marketplace.catalog.dto.ProductResponse;
import com.marketplace.catalog.dto.ProductUpdateRequest;
import com.marketplace.catalog.dto.ProductVariantRequest;
import com.marketplace.catalog.dto.ProductVariantResponse;
import com.marketplace.catalog.entity.Category;
import com.marketplace.catalog.entity.Product;
import com.marketplace.catalog.entity.ProductStatus;
import com.marketplace.catalog.event.ProductCatalogEvent;
import com.marketplace.catalog.repository.CategoryRepository;
import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.common.config.RabbitConfig;
import com.marketplace.common.exception.ConflictException;
import com.marketplace.common.exception.InvalidRequestException;
import com.marketplace.common.exception.OwnershipViolationException;
import com.marketplace.common.exception.ResourceNotFoundException;
import com.marketplace.common.outbox.DomainEventPublisher;
import com.marketplace.common.web.PageableSupport;
import com.marketplace.seller.entity.Seller;
import com.marketplace.seller.entity.SellerStatus;
import com.marketplace.seller.repository.SellerRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProductServiceImpl implements ProductService {

  private final ProductRepository productRepository;
  private final CategoryRepository categoryRepository;
  private final SellerRepository sellerRepository;
  private final InventoryReservationService inventoryReservationService;
  private final DomainEventPublisher eventPublisher;

  public ProductServiceImpl(
      ProductRepository productRepository,
      CategoryRepository categoryRepository,
      SellerRepository sellerRepository,
      InventoryReservationService inventoryReservationService,
      DomainEventPublisher eventPublisher) {
    this.productRepository = productRepository;
    this.categoryRepository = categoryRepository;
    this.sellerRepository = sellerRepository;
    this.inventoryReservationService = inventoryReservationService;
    this.eventPublisher = eventPublisher;
  }

  @Override
  @Transactional
  public ProductResponse create(UUID userId, ProductRequest request) {
    Seller seller = requireSellerProfile(userId);
    Category category = findCategory(request.categoryId());
    Product product =
        new Product(
            seller.getId(),
            category,
            request.title(),
            request.description(),
            request.price(),
            request.stockQuantity(),
            request.maxOrderQuantity());
    product.setBrand(request.brand());
    product.replaceImages(request.imageUrls() == null ? List.of() : request.imageUrls());
    product.replaceVariants(
        toVariantDefinitions(
            request.variants(), request.price(), request.stockQuantity(), defaultSku()));
    flushProduct(product);
    inventoryReservationService.seed(product.getId(), product.getStockQuantity());
    product
        .getVariants()
        .forEach(
            variant ->
                inventoryReservationService.seed(variant.getId(), variant.getStockQuantity()));
    publishCatalogEvent("product.created", ProductCatalogEvent.created(product.getId()));
    return toResponse(product);
  }

  @Override
  @Transactional
  public ProductResponse update(UUID productId, UUID userId, ProductUpdateRequest request) {
    Seller seller = requireSellerProfile(userId);
    Product product = findOwnedProduct(productId, seller.getId());
    Category category = findCategory(request.categoryId());
    int stockBeforeUpdate = product.getStockQuantity();
    product.applyUpdate(
        request.title(),
        request.description(),
        request.price(),
        request.stockQuantity(),
        category,
        request.maxOrderQuantity());
    product.setBrand(request.brand());
    if (request.imageUrls() != null) {
      product.replaceImages(request.imageUrls());
    }
    if (request.variants() != null) {
      product.replaceVariants(
          toVariantDefinitions(
              request.variants(), request.price(), request.stockQuantity(), defaultSku()));
      flushProduct(product);
      product
          .getVariants()
          .forEach(
              variant ->
                  inventoryReservationService.seed(variant.getId(), variant.getStockQuantity()));
    }
    inventoryReservationService.adjust(productId, product.getStockQuantity() - stockBeforeUpdate);
    publishCatalogEvent("product.updated", ProductCatalogEvent.updated(product.getId()));
    return toResponse(product);
  }

  @Override
  @Transactional
  public void publish(UUID productId, UUID userId) {
    Seller seller = requireApprovedSeller(userId);
    Product product = findOwnedProduct(productId, seller.getId());
    product.publish();
    publishCatalogEvent("product.updated", ProductCatalogEvent.updated(product.getId()));
  }

  @Override
  @Transactional
  public void archive(UUID productId, UUID userId) {
    Seller seller = requireSellerProfile(userId);
    Product product = findOwnedProduct(productId, seller.getId());
    product.archive();
    publishCatalogEvent("product.updated", ProductCatalogEvent.updated(product.getId()));
  }

  @Override
  @Transactional(readOnly = true)
  public ProductResponse getById(UUID productId, UUID requesterId) {
    Product product = findProduct(productId);
    boolean requesterIsOwner = false;
    if (requesterId != null) {
      Seller seller = sellerRepository.findByUserId(requesterId).orElse(null);
      requesterIsOwner = seller != null && seller.getId().equals(product.getSellerId());
    }

    boolean publiclyVisible =
        product.getStatus() == ProductStatus.PUBLISHED
            && sellerRepository
                .findById(product.getSellerId())
                .map(seller -> seller.getStatus() == SellerStatus.APPROVED)
                .orElse(false);
    if (!requesterIsOwner && !publiclyVisible) {
      throw new ResourceNotFoundException(
          "PRODUCT_NOT_FOUND", "Product " + productId + " does not exist");
    }
    return toResponse(product);
  }

  @Override
  @Transactional(readOnly = true)
  public Page<ProductResponse> search(
      UUID sellerId,
      UUID categoryId,
      BigDecimal minPrice,
      BigDecimal maxPrice,
      String keyword,
      Pageable pageable) {
    if (minPrice != null && maxPrice != null && minPrice.compareTo(maxPrice) > 0) {
      throw new InvalidRequestException(
          "INVALID_PRICE_RANGE", "Minimum price cannot be greater than maximum price");
    }
    String trimmedKeyword = SearchKeywords.normalize(keyword);
    String normalizedKeyword =
        trimmedKeyword == null ? null : SearchKeywords.escapeLike(trimmedKeyword);
    Pageable safePageable =
        PageableSupport.restrictedSort(
            pageable,
            Set.of("createdAt", "price", "title"),
            Sort.by(Sort.Direction.DESC, "createdAt"));
    return productRepository
        .search(sellerId, categoryId, minPrice, maxPrice, normalizedKeyword, safePageable)
        .map(this::toResponse);
  }

  @Override
  @Transactional(readOnly = true)
  public Page<ProductResponse> findBySeller(UUID userId, Pageable pageable) {
    Seller seller = requireSellerProfile(userId);
    return productRepository
        .findBySellerId(
            seller.getId(),
            PageableSupport.restrictedSort(
                pageable,
                Set.of("createdAt", "price", "title", "status", "stockQuantity"),
                Sort.by(Sort.Direction.DESC, "createdAt")))
        .map(this::toResponse);
  }

  @Override
  @Transactional(readOnly = true)
  public List<ProductResponse> findPopular(UUID categoryId, int limit) {
    int cappedLimit = Math.min(Math.max(limit, 1), PageableSupport.MAX_PAGE_SIZE);
    return productRepository.findPopular(categoryId, cappedLimit).stream()
        .map(this::toResponse)
        .toList();
  }

  private Seller requireSellerProfile(UUID userId) {
    Seller seller =
        sellerRepository
            .findByUserId(userId)
            .orElseThrow(
                () ->
                    new ConflictException(
                        "SELLER_PROFILE_REQUIRED",
                        "Register a seller profile before creating listings"));
    if (seller.getStatus() == SellerStatus.SUSPENDED) {
      throw new ConflictException(
          "SELLER_SUSPENDED", "Your store is suspended and cannot create new listings");
    }
    return seller;
  }

  private Seller requireApprovedSeller(UUID userId) {
    Seller seller =
        sellerRepository
            .findByUserId(userId)
            .orElseThrow(
                () ->
                    new ConflictException(
                        "SELLER_PROFILE_REQUIRED",
                        "Register a seller profile before publishing listings"));
    if (seller.getStatus() != SellerStatus.APPROVED) {
      throw new ConflictException(
          "SELLER_NOT_APPROVED",
          "Your store must be approved by an admin before listings can be published");
    }
    return seller;
  }

  private Product findProduct(UUID productId) {
    return productRepository
        .findById(productId)
        .orElseThrow(
            () ->
                new ResourceNotFoundException(
                    "PRODUCT_NOT_FOUND", "Product " + productId + " does not exist"));
  }

  private Product findOwnedProduct(UUID productId, UUID sellerId) {
    Product product = findProduct(productId);
    if (!product.getSellerId().equals(sellerId)) {
      throw new OwnershipViolationException("Seller does not own product " + productId);
    }
    return product;
  }

  private Category findCategory(UUID categoryId) {
    return categoryRepository
        .findById(categoryId)
        .orElseThrow(
            () ->
                new ResourceNotFoundException(
                    "CATEGORY_NOT_FOUND", "Category " + categoryId + " does not exist"));
  }

  private void publishCatalogEvent(String routingKey, ProductCatalogEvent event) {
    eventPublisher.publish(RabbitConfig.CATALOG_EXCHANGE, routingKey, event);
  }

  private ProductResponse toResponse(Product product) {
    List<ProductVariantResponse> variants =
        product.getVariants().stream().map(this::toVariantResponse).toList();
    BigDecimal compareAtPrice =
        product.getVariants().stream()
            .map(com.marketplace.catalog.entity.ProductVariant::getCompareAtPrice)
            .filter(java.util.Objects::nonNull)
            .max(BigDecimal::compareTo)
            .orElse(null);
    return new ProductResponse(
        product.getId(),
        product.getSellerId(),
        product.getCategory().getId(),
        product.getCategory().getSlug(),
        product.getCategory().getName(),
        product.getTitle(),
        product.getDescription(),
        product.getPrice(),
        product.getStockQuantity(),
        product.getStatus().name(),
        product.getImages().stream().map(image -> image.getUrl()).toList(),
        product.getCreatedAt(),
        product.getBrand(),
        variants,
        compareAtPrice,
        product.getStockQuantity() > 0,
        product.getMaxOrderQuantity());
  }

  private ProductVariantResponse toVariantResponse(
      com.marketplace.catalog.entity.ProductVariant variant) {
    return new ProductVariantResponse(
        variant.getId(),
        variant.getSku(),
        variant.getName(),
        variant.getPrice(),
        variant.getCompareAtPrice(),
        variant.getStockQuantity(),
        variant.getAttributes(),
        variant.getStockQuantity() > 0);
  }

  private List<Product.VariantDefinition> toVariantDefinitions(
      List<ProductVariantRequest> variants,
      BigDecimal price,
      int stockQuantity,
      String generatedSku) {
    if (variants == null || variants.isEmpty()) {
      return List.of(
          new Product.VariantDefinition(
              generatedSku, "Standard", price, null, stockQuantity, java.util.Map.of()));
    }
    return variants.stream()
        .map(
            variant ->
                new Product.VariantDefinition(
                    variant.sku(),
                    variant.name(),
                    variant.price(),
                    variant.compareAtPrice(),
                    variant.stockQuantity(),
                    variant.attributes()))
        .toList();
  }

  private String defaultSku() {
    return "SKU-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
  }

  private void flushProduct(Product product) {
    try {
      productRepository.saveAndFlush(product);
    } catch (DataIntegrityViolationException ex) {
      throw new ConflictException(
          "SKU_ALREADY_EXISTS", "One or more SKU identifiers are already in use");
    }
  }
}
