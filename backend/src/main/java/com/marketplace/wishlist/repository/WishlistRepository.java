package com.marketplace.wishlist.repository;

import com.marketplace.wishlist.entity.WishlistItem;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WishlistRepository extends JpaRepository<WishlistItem, UUID> {

    List<WishlistItem> findByBuyerIdOrderByCreatedAtDesc(UUID buyerId);

    boolean existsByBuyerIdAndProductId(UUID buyerId, UUID productId);

    void deleteByBuyerIdAndProductId(UUID buyerId, UUID productId);
}
