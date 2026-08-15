package com.marketplace.catalog.service;

import com.marketplace.catalog.dto.ProductRequest;
import com.marketplace.catalog.dto.ProductResponse;
import com.marketplace.catalog.dto.ProductUpdateRequest;
import com.marketplace.catalog.entity.Category;
import com.marketplace.catalog.entity.Product;
import com.marketplace.catalog.entity.ProductStatus;
import com.marketplace.catalog.event.ProductCatalogEvent;
import com.marketplace.catalog.repository.CategoryRepository;
import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.common.config.RabbitConfig;
import com.marketplace.common.exception.ConflictException;
import com.marketplace.common.exception.OwnershipViolationException;
import com.marketplace.common.exception.ResourceNotFoundException;
import com.marketplace.common.web.PageableSupport;
import com.marketplace.seller.entity.Seller;import com.marketplace.seller.entity.SellerStatus;
import com.marketplace.seller.repository.SellerRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ProductServiceImpl implements ProductService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final SellerRepository sellerRepository;
    private final InventoryReservationService inventoryReservationService;
    private final RabbitTemplate rabbitTemplate;

    public ProductServiceImpl(
            ProductRepository productRepository,
            CategoryRepository categoryRepository,
            SellerRepository sellerRepository,
            InventoryReservationService inventoryReservationService,
            RabbitTemplate rabbitTemplate) {
        this.productRepository = productRepository;
        this.categoryRepository = categoryRepository;
        this.sellerRepository = sellerRepository;
        this.inventoryReservationService = inventoryReservationService;
        this.rabbitTemplate = rabbitTemplate;
    }

    @Override
    @Transactional
    public ProductResponse create(UUID userId, ProductRequest request) {
        Seller seller = requireSellerProfile(userId);
        Category category = findCategory(request.categoryId());
        Product product = new Product(
                seller.getId(), category, request.title(), request.description(), request.price(), request.stockQuantity());
        product.replaceImages(request.imageUrls() == null ? List.of() : request.imageUrls());
        productRepository.save(product);
        // Safe to seed unconditionally here (as opposed to update()'s delta approach): this key
        // cannot already exist, since the product itself didn't exist a moment ago, so there is
        // nothing concurrent to stomp on.
        inventoryReservationService.seed(product.getId(), product.getStockQuantity());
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
        product.applyUpdate(request.title(), request.description(), request.price(), request.stockQuantity(), category);
        if (request.imageUrls() != null) {
            product.replaceImages(request.imageUrls());
        }
        // A relative adjustment, not inventoryReservationService.seed() — seed() overwrites the
        // counter outright, which would silently undo every unit sold since this product was last
        // read from Postgres if a checkout decremented the Redis counter in the meantime. The
        // delta composes correctly with concurrent reserve()/release() calls regardless of
        // ordering, because it's a relative INCRBY/DECRBY rather than an absolute SET.
        inventoryReservationService.adjust(productId, request.stockQuantity() - stockBeforeUpdate);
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
        boolean isDraft = product.getStatus() == ProductStatus.DRAFT;
        
        boolean requesterIsOwner = false;
        if (requesterId != null) {
            Seller seller = sellerRepository.findByUserId(requesterId).orElse(null);
            requesterIsOwner = seller != null && seller.getId().equals(product.getSellerId());
        }

        if (isDraft && !requesterIsOwner) {
            // A draft was never published to anyone but its own seller, so it doesn't exist as
            // far as anyone else is concerned — this was previously a real data leak: any DRAFT
            // product's title, description, and price was fetchable by an unauthenticated caller
            // who knew (or guessed, or scraped from another response) its id. The owning seller
            // can still fetch it, since the seller-side edit flow reuses this same endpoint.
            // ARCHIVED products stay visible to everyone, since a delisted product can still be
            // linked from a buyer's past order or review.
            throw new ResourceNotFoundException("PRODUCT_NOT_FOUND", "Product " + productId + " does not exist");
        }
        return toResponse(product);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ProductResponse> search(
            UUID categoryId, BigDecimal minPrice, BigDecimal maxPrice, String keyword, Pageable pageable) {
        String normalizedKeyword = (keyword == null || keyword.isBlank()) ? null : keyword.trim();
        return productRepository
                .search(categoryId, minPrice, maxPrice, normalizedKeyword, PageableSupport.capped(pageable))
                .map(this::toResponse);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ProductResponse> findBySeller(UUID userId, Pageable pageable) {
        Seller seller = requireSellerProfile(userId);
        return productRepository.findBySellerId(seller.getId(), PageableSupport.capped(pageable)).map(this::toResponse);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProductResponse> findPopular(UUID categoryId, int limit) {
        int cappedLimit = Math.min(Math.max(limit, 1), PageableSupport.MAX_PAGE_SIZE);
        return productRepository.findPopular(categoryId, cappedLimit).stream().map(this::toResponse).toList();
    }

    private Seller requireSellerProfile(UUID userId) {
        Seller seller = sellerRepository.findByUserId(userId)
                .orElseThrow(() -> new ConflictException("SELLER_PROFILE_REQUIRED", "Register a seller profile before creating listings"));
        if (seller.getStatus() == SellerStatus.SUSPENDED) {
            throw new ConflictException("SELLER_SUSPENDED", "Your store is suspended and cannot create new listings");
        }
        return seller;
    }

    private Seller requireApprovedSeller(UUID userId) {
        Seller seller = sellerRepository.findByUserId(userId)
                .orElseThrow(() -> new ConflictException("SELLER_PROFILE_REQUIRED", "Register a seller profile before publishing listings"));
        if (seller.getStatus() != SellerStatus.APPROVED) {
            throw new ConflictException(
                    "SELLER_NOT_APPROVED", "Your store must be approved by an admin before listings can be published");
        }
        return seller;
    }

    private Product findProduct(UUID productId) {
        return productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("PRODUCT_NOT_FOUND", "Product " + productId + " does not exist"));
    }

    private Product findOwnedProduct(UUID productId, UUID sellerId) {
        Product product = findProduct(productId);
        if (!product.getSellerId().equals(sellerId)) {
            throw new OwnershipViolationException("Seller does not own product " + productId);
        }
        return product;
    }

    private Category findCategory(UUID categoryId) {
        return categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResourceNotFoundException("CATEGORY_NOT_FOUND", "Category " + categoryId + " does not exist"));
    }

    private void publishCatalogEvent(String routingKey, ProductCatalogEvent event) {
        rabbitTemplate.convertAndSend(RabbitConfig.CATALOG_EXCHANGE, routingKey, event);
    }

    private ProductResponse toResponse(Product product) {
        return new ProductResponse(
                product.getId(),
                product.getSellerId(),
                product.getCategory().getName(),
                product.getTitle(),
                product.getDescription(),
                product.getPrice(),
                product.getStockQuantity(),
                product.getStatus().name(),
                product.getImages().stream().map(image -> image.getUrl()).toList(),
                product.getCreatedAt());
    }
}
