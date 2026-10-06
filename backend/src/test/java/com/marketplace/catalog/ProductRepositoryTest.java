package com.marketplace.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import com.marketplace.catalog.entity.Category;
import com.marketplace.catalog.entity.Product;
import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.seller.entity.Seller;
import java.math.BigDecimal;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.ActiveProfiles;

@DataJpaTest
@ActiveProfiles("test")
class ProductRepositoryTest {

  @Autowired private ProductRepository productRepository;
  @Autowired private TestEntityManager entityManager;

  @Test
  void findCartProductById_loadsImagesBeforeThePersistenceContextCloses() {
    Category category =
        entityManager.persist(new Category("Cart test", "cart-test-" + UUID.randomUUID(), null));
    Product product =
        new Product(
            UUID.randomUUID(),
            category,
            "Ceramic lamp",
            "A cart-ready product",
            new BigDecimal("79.00"),
            10);
    product.addImage("/images/catalog/ceramic-lamp.webp", (short) 0);
    product.publish();
    productRepository.saveAndFlush(product);
    UUID productId = product.getId();
    entityManager.clear();

    Product loaded = productRepository.findCartProductById(productId).orElseThrow();
    entityManager.detach(loaded);

    assertThat(loaded.getImages())
        .singleElement()
        .extracting(image -> image.getUrl())
        .isEqualTo("/images/catalog/ceramic-lamp.webp");
  }

  @Test
  void search_matchesBrandAndExcludesSuspendedSellers() {
    Category category =
        entityManager.persist(
            new Category("Search test", "search-test-" + UUID.randomUUID(), null));
    Seller approvedSeller = new Seller(UUID.randomUUID(), "Approved Store");
    approvedSeller.approve();
    entityManager.persist(approvedSeller);
    Seller suspendedSeller = new Seller(UUID.randomUUID(), "Suspended Store");
    suspendedSeller.approve();
    suspendedSeller.suspend();
    entityManager.persist(suspendedSeller);

    Product visible =
        new Product(
            approvedSeller.getId(),
            category,
            "Visible product",
            "Catalog description",
            new BigDecimal("25.00"),
            4);
    visible.setBrand("Distinctive Brand");
    visible.publish();
    productRepository.save(visible);
    Product hidden =
        new Product(
            suspendedSeller.getId(),
            category,
            "Hidden product",
            "Catalog description",
            new BigDecimal("20.00"),
            4);
    hidden.setBrand("Distinctive Brand");
    hidden.publish();
    productRepository.saveAndFlush(hidden);

    var results =
        productRepository.search(
            null, null, null, null, "distinctive brand", PageRequest.of(0, 20));

    assertThat(results.getContent()).containsExactly(visible);
  }

  @Test
  void search_filtersPublishedListingsByApprovedSeller() {
    Category category =
        entityManager.persist(new Category("Store test", "store-test-" + UUID.randomUUID(), null));
    Seller firstSeller = new Seller(UUID.randomUUID(), "First Store");
    firstSeller.approve();
    entityManager.persist(firstSeller);
    Seller secondSeller = new Seller(UUID.randomUUID(), "Second Store");
    secondSeller.approve();
    entityManager.persist(secondSeller);
    Product firstProduct =
        new Product(
            firstSeller.getId(),
            category,
            "First product",
            "Description",
            new BigDecimal("10.00"),
            2);
    firstProduct.publish();
    productRepository.save(firstProduct);
    Product secondProduct =
        new Product(
            secondSeller.getId(),
            category,
            "Second product",
            "Description",
            new BigDecimal("12.00"),
            2);
    secondProduct.publish();
    productRepository.saveAndFlush(secondProduct);

    var results =
        productRepository.search(
            firstSeller.getId(), null, null, null, null, PageRequest.of(0, 20));

    assertThat(results.getContent()).containsExactly(firstProduct);
  }

  @Test
  void search_matchesCategoryNameAndDescriptionAndFollowsEdits() {
    Category category =
        entityManager.persist(
            new Category("Lantern Works", "lantern-works-" + UUID.randomUUID(), null));
    Seller seller = new Seller(UUID.randomUUID(), "Lantern Store");
    seller.approve();
    entityManager.persist(seller);
    Product product =
        new Product(
            seller.getId(),
            category,
            "Plain title",
            "Pressed from reclaimed driftwood",
            new BigDecimal("30.00"),
            3);
    product.publish();
    productRepository.saveAndFlush(product);

    assertThat(
            productRepository
                .search(null, null, null, null, "LANTERN works", PageRequest.of(0, 20))
                .getContent())
        .containsExactly(product);
    assertThat(
            productRepository
                .search(null, null, null, null, "driftwood", PageRequest.of(0, 20))
                .getContent())
        .containsExactly(product);

    product.setBrand("Renamed Maker");
    productRepository.saveAndFlush(product);

    assertThat(
            productRepository
                .search(null, null, null, null, "renamed maker", PageRequest.of(0, 20))
                .getContent())
        .containsExactly(product);
    assertThat(
            productRepository
                .search(null, null, null, null, "no such term", PageRequest.of(0, 20))
                .getContent())
        .isEmpty();
  }
}
