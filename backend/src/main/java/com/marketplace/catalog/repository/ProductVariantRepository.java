package com.marketplace.catalog.repository;

import com.marketplace.catalog.entity.ProductVariant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProductVariantRepository extends JpaRepository<ProductVariant, UUID> {

  List<ProductVariant> findByProductId(UUID productId);

  Optional<ProductVariant> findByIdAndProductId(UUID id, UUID productId);

  Optional<ProductVariant> findFirstByProductIdAndStockQuantityGreaterThanOrderByPriceAsc(
      UUID productId, int stockQuantity);

  @Query(
      "select distinct v from ProductVariant v join fetch v.product p left join fetch p.images where v.id = :variantId")
  Optional<ProductVariant> findDetailedById(@Param("variantId") UUID variantId);

  @Modifying
  @Query(
      "update ProductVariant v set v.stockQuantity = v.stockQuantity - :quantity, v.version = v.version + 1 "
          + "where v.id = :variantId and v.stockQuantity >= :quantity")
  int decrementStock(@Param("variantId") UUID variantId, @Param("quantity") int quantity);

  @Modifying
  @Query(
      "update ProductVariant v set v.stockQuantity = v.stockQuantity + :quantity, v.version = v.version + 1 "
          + "where v.id = :variantId")
  int releaseStock(@Param("variantId") UUID variantId, @Param("quantity") int quantity);
}
