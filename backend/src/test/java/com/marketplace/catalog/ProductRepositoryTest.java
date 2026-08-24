package com.marketplace.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import com.marketplace.catalog.entity.Category;
import com.marketplace.catalog.entity.Product;
import com.marketplace.catalog.repository.ProductRepository;
import java.math.BigDecimal;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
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
}
