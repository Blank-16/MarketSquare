package com.marketplace.order.service;

import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.catalog.repository.ProductVariantRepository;
import com.marketplace.catalog.service.InventoryReservationService;
import com.marketplace.order.entity.Order;
import com.marketplace.order.entity.OrderItem;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Component;

@Component
public class OrderInventoryReleaser {

  private final ProductRepository productRepository;
  private final ProductVariantRepository productVariantRepository;
  private final InventoryReservationService inventoryReservationService;

  public OrderInventoryReleaser(
      ProductRepository productRepository,
      ProductVariantRepository productVariantRepository,
      InventoryReservationService inventoryReservationService) {
    this.productRepository = productRepository;
    this.productVariantRepository = productVariantRepository;
    this.inventoryReservationService = inventoryReservationService;
  }

  public List<OrderInventoryRelease> releaseDatabaseInventory(Order order) {
    List<OrderInventoryRelease> releases = new ArrayList<>();
    for (OrderItem item : order.getItems()) {
      productRepository
          .findById(item.getProductId())
          .ifPresent(product -> product.release(item.getQuantity()));
      if (item.getVariantId() != null) {
        productVariantRepository.releaseStock(item.getVariantId(), item.getQuantity());
      }
      UUID inventoryItemId =
          item.getVariantId() == null ? item.getProductId() : item.getVariantId();
      releases.add(new OrderInventoryRelease(inventoryItemId, item.getQuantity()));
    }
    return List.copyOf(releases);
  }

  public void releaseAdmissionInventory(UUID orderId, List<OrderInventoryRelease> releases) {
    releases.forEach(
        release ->
            inventoryReservationService.releaseOnce(
                release.inventoryItemId(), release.quantity(), orderId));
  }
}
