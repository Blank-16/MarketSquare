package com.marketplace.wishlist.service;

import com.marketplace.catalog.entity.Product;
import com.marketplace.catalog.entity.ProductStatus;
import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.common.exception.ConflictException;
import com.marketplace.common.exception.ResourceNotFoundException;
import com.marketplace.wishlist.dto.WishlistItemResponse;
import com.marketplace.wishlist.entity.WishlistItem;
import com.marketplace.wishlist.repository.WishlistRepository;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WishlistServiceImpl implements WishlistService {

    private final WishlistRepository wishlistRepository;
    private final ProductRepository productRepository;

    public WishlistServiceImpl(WishlistRepository wishlistRepository, ProductRepository productRepository) {
        this.wishlistRepository = wishlistRepository;
        this.productRepository = productRepository;
    }

    @Override
    @Transactional
    public List<WishlistItemResponse> add(UUID buyerId, UUID productId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("PRODUCT_NOT_FOUND", "Product " + productId + " does not exist"));
        if (product.getStatus() == ProductStatus.DRAFT) {
            // Same rule as the public product-detail endpoint: an unpublished draft doesn't
            // exist as far as any buyer-facing feature is concerned. Without this check, a
            // draft's title/price/image would leak through the wishlist list view even though
            // its own detail page correctly 404s.
            throw new ResourceNotFoundException("PRODUCT_NOT_FOUND", "Product " + productId + " does not exist");
        }
        if (wishlistRepository.existsByBuyerIdAndProductId(buyerId, productId)) {
            throw new ConflictException("ALREADY_IN_WISHLIST", "This product is already in your wishlist");
        }
        wishlistRepository.save(new WishlistItem(buyerId, productId));
        return list(buyerId);
    }

    @Override
    @Transactional
    public List<WishlistItemResponse> remove(UUID buyerId, UUID productId) {
        wishlistRepository.deleteByBuyerIdAndProductId(buyerId, productId);
        return list(buyerId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<WishlistItemResponse> list(UUID buyerId) {
        List<WishlistItem> items = wishlistRepository.findByBuyerIdOrderByCreatedAtDesc(buyerId);

        Map<UUID, Instant> addedAtByProductId =
                items.stream().collect(Collectors.toMap(WishlistItem::getProductId, WishlistItem::getCreatedAt));

        Map<UUID, Product> productsById = productRepository
                .findAllById(addedAtByProductId.keySet())
                .stream()
                .collect(Collectors.toMap(Product::getId, product -> product));

        return addedAtByProductId.entrySet().stream()
                .filter(entry -> productsById.containsKey(entry.getKey()))
                .map(entry -> toResponse(productsById.get(entry.getKey()), entry.getValue()))
                .sorted(Comparator.comparing(WishlistItemResponse::addedAt).reversed())
                .toList();
    }

    private WishlistItemResponse toResponse(Product product, Instant addedAt) {
        String imageUrl = product.getImages().isEmpty() ? null : product.getImages().get(0).getUrl();
        return new WishlistItemResponse(
                product.getId(),
                product.getTitle(),
                product.getPrice(),
                imageUrl,
                product.getStatus() == ProductStatus.PUBLISHED && product.getStockQuantity() > 0,
                addedAt);
    }
}
