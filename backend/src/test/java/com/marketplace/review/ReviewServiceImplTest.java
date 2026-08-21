package com.marketplace.review;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.marketplace.catalog.entity.Product;
import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.order.entity.OrderItem;
import com.marketplace.order.entity.OrderStatus;
import com.marketplace.order.repository.OrderItemRepository;
import com.marketplace.review.dto.ReviewRequest;
import com.marketplace.review.repository.ReviewRepository;
import com.marketplace.review.service.ReviewServiceImpl;
import com.marketplace.seller.entity.Seller;
import com.marketplace.seller.repository.SellerRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class ReviewServiceImplTest {

  @Test
  void createUpdatesTheOwningSellerProfileRating() {
    ReviewRepository reviewRepository = mock(ReviewRepository.class);
    OrderItemRepository orderItemRepository = mock(OrderItemRepository.class);
    ProductRepository productRepository = mock(ProductRepository.class);
    SellerRepository sellerRepository = mock(SellerRepository.class);
    ReviewServiceImpl service =
        new ReviewServiceImpl(
            reviewRepository, orderItemRepository, productRepository, sellerRepository);

    UUID buyerId = UUID.randomUUID();
    UUID productId = UUID.randomUUID();
    UUID sellerId = UUID.randomUUID();
    OrderItem orderItem = mock(OrderItem.class);
    Product product = mock(Product.class);
    Seller seller = mock(Seller.class);

    when(orderItemRepository.findDeliveredItems(productId, buyerId, OrderStatus.DELIVERED))
        .thenReturn(List.of(orderItem));
    when(reviewRepository.existsByOrderItemId(orderItem.getId())).thenReturn(false);
    when(productRepository.findById(productId)).thenReturn(Optional.of(product));
    when(product.getSellerId()).thenReturn(sellerId);
    when(sellerRepository.findById(sellerId)).thenReturn(Optional.of(seller));
    when(reviewRepository.findAverageRatingForSeller(sellerId)).thenReturn(4.256);

    service.create(buyerId, new ReviewRequest(productId, (short) 5, "Excellent"));

    verify(seller).setAverageRating(new BigDecimal("4.26"));
    verify(sellerRepository).save(seller);
  }
}
