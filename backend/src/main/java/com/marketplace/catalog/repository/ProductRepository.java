package com.marketplace.catalog.repository;

import com.marketplace.catalog.entity.Product;
import com.marketplace.catalog.entity.ProductStatus;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProductRepository extends JpaRepository<Product, UUID> {

  @Query("select distinct p from Product p left join fetch p.images where p.id = :productId")
  Optional<Product> findCartProductById(@Param("productId") UUID productId);

  @Query(
      "select p from Product p where p.status = 'PUBLISHED' "
          + "and exists (select s.id from Seller s where s.id = p.sellerId and s.status = 'APPROVED') "
          + "and (:sellerId is null or p.sellerId = :sellerId) "
          + "and (:categoryId is null or p.category.id = :categoryId) "
          + "and (:minPrice is null or p.price >= :minPrice) "
          + "and (:maxPrice is null or p.price <= :maxPrice) "
          + "and (cast(:keyword as String) is null "
          + "or lower(p.title) like lower(concat('%', cast(:keyword as String), '%')) "
          + "or lower(p.brand) like lower(concat('%', cast(:keyword as String), '%')) "
          + "or lower(p.description) like lower(concat('%', cast(:keyword as String), '%')) "
          + "or lower(p.category.name) like lower(concat('%', cast(:keyword as String), '%')))")
  Page<Product> search(
      @Param("sellerId") UUID sellerId,
      @Param("categoryId") UUID categoryId,
      @Param("minPrice") BigDecimal minPrice,
      @Param("maxPrice") BigDecimal maxPrice,
      @Param("keyword") String keyword,
      Pageable pageable);

  Page<Product> findBySellerId(UUID sellerId, Pageable pageable);

  Page<Product> findByStatus(ProductStatus status, Pageable pageable);

  @Modifying
  @Query(
      "update Product p set p.stockQuantity = p.stockQuantity - :quantity, p.version = p.version + 1 "
          + "where p.id = :productId and p.stockQuantity >= :quantity")
  int decrementStock(@Param("productId") UUID productId, @Param("quantity") int quantity);

  @Query(
      value =
          "select p.* from products p "
              + "join popular_products pp on pp.product_id = p.id "
              + "join sellers s on s.id = p.seller_id and s.status = 'APPROVED' "
              + "where (:categoryId is null or pp.category_id = :categoryId) "
              + "and p.status = 'PUBLISHED' "
              + "order by pp.order_count desc "
              + "limit :limit",
      nativeQuery = true)
  List<Product> findPopular(@Param("categoryId") UUID categoryId, @Param("limit") int limit);
}
