package com.marketplace.cart.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.marketplace.cart.dto.CartLine;
import com.marketplace.cart.dto.CartResponse;
import com.marketplace.catalog.entity.Product;
import com.marketplace.catalog.entity.ProductStatus;
import com.marketplace.catalog.entity.ProductVariant;
import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.catalog.repository.ProductVariantRepository;
import com.marketplace.common.exception.ConflictException;
import com.marketplace.common.exception.ResourceNotFoundException;
import com.marketplace.promotion.service.PromotionService;
import java.math.BigDecimal;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.UnaryOperator;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.RedisOperations;
import org.springframework.data.redis.core.SessionCallback;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

@Service
public class CartServiceImpl implements CartService {

  private static final String KEY_PREFIX = "cart:";
  private static final String COUPON_KEY_PREFIX = "cart:coupon:";
  private static final TypeReference<List<CartLine>> CART_LINES_TYPE = new TypeReference<>() {};
  private static final int MAX_OPTIMISTIC_LOCK_RETRIES = 5;
  private static final int MAX_CART_LINES = 100;

  private final StringRedisTemplate redisTemplate;
  private final ProductRepository productRepository;
  private final ProductVariantRepository productVariantRepository;
  private final ObjectMapper objectMapper;
  private final Duration cartTtl;
  private final PromotionService promotionService;

  public CartServiceImpl(
      StringRedisTemplate redisTemplate,
      ProductRepository productRepository,
      ProductVariantRepository productVariantRepository,
      ObjectMapper objectMapper,
      PromotionService promotionService,
      @Value("${marketplace.cart.ttl-minutes}") long cartTtlMinutes) {
    this.redisTemplate = redisTemplate;
    this.productRepository = productRepository;
    this.productVariantRepository = productVariantRepository;
    this.objectMapper = objectMapper;
    this.promotionService = promotionService;
    this.cartTtl = Duration.ofMinutes(cartTtlMinutes);
  }

  @Override
  public CartResponse addItem(UUID buyerId, UUID productId, int quantity) {
    return addItem(buyerId, productId, null, quantity);
  }

  @Override
  public CartResponse addItem(UUID buyerId, UUID productId, UUID variantId, int quantity) {
    Product product =
        productRepository
            .findCartProductById(productId)
            .orElseThrow(
                () ->
                    new ResourceNotFoundException(
                        "PRODUCT_NOT_FOUND", "Product " + productId + " does not exist"));
    if (product.getStatus() != ProductStatus.PUBLISHED) {
      throw new ConflictException(
          "PRODUCT_NOT_AVAILABLE", "Product " + productId + " is not currently available");
    }
    ProductVariant variant = resolveVariant(product, variantId);
    if (product.getMaxOrderQuantity() != null
        && product.getMaxOrderQuantity() > 0
        && quantity > product.getMaxOrderQuantity()) {
      throw new ConflictException(
          "PURCHASE_LIMIT_EXCEEDED",
          "Seller has limited this item to at most "
              + product.getMaxOrderQuantity()
              + " units per order");
    }
    if (variant.getStockQuantity() < quantity) {
      throw new ConflictException(
          "INSUFFICIENT_STOCK", "Only " + variant.getStockQuantity() + " units are available");
    }
    List<CartLine> updated =
        mutateCartAtomically(buyerId, current -> mergeLine(current, product, variant, quantity));
    return toResponse(buyerId, updated);
  }

  @Override
  public CartResponse removeItem(UUID buyerId, UUID lineId) {
    List<CartLine> updated =
        mutateCartAtomically(
            buyerId,
            current -> {
              List<CartLine> result = new ArrayList<>(current);
              result.removeIf(line -> line.inventoryItemId().equals(lineId));
              return result;
            });
    return toResponse(buyerId, updated);
  }

  @Override
  public CartResponse updateQuantity(UUID buyerId, UUID lineId, int quantity) {
    List<CartLine> updated =
        mutateCartAtomically(
            buyerId,
            current -> {
              List<CartLine> result = new ArrayList<>(current);
              for (int index = 0; index < result.size(); index++) {
                CartLine line = result.get(index);
                if (!line.inventoryItemId().equals(lineId)) {
                  continue;
                }
                Product product =
                    productRepository
                        .findById(line.productId())
                        .orElseThrow(
                            () ->
                                new ResourceNotFoundException(
                                    "PRODUCT_NOT_FOUND",
                                    "The product in this cart no longer exists"));
                if (product.getMaxOrderQuantity() != null
                    && product.getMaxOrderQuantity() > 0
                    && quantity > product.getMaxOrderQuantity()) {
                  throw new ConflictException(
                      "PURCHASE_LIMIT_EXCEEDED",
                      "Seller has limited this item to at most "
                          + product.getMaxOrderQuantity()
                          + " units per order");
                }
                int available =
                    line.variantId() == null
                        ? product.getStockQuantity()
                        : productVariantRepository
                            .findById(line.variantId())
                            .orElseThrow(
                                () ->
                                    new ResourceNotFoundException(
                                        "VARIANT_NOT_FOUND",
                                        "The product option in this cart no longer exists"))
                            .getStockQuantity();
                if (quantity > available) {
                  throw new ConflictException(
                      "INSUFFICIENT_STOCK", "Only " + available + " units are available");
                }
                result.set(
                    index,
                    line.withQuantity(quantity)
                        .withInventory(available, product.getMaxOrderQuantity()));
                return result;
              }
              throw new ResourceNotFoundException(
                  "CART_LINE_NOT_FOUND", "The cart item no longer exists");
            });
    return toResponse(buyerId, updated);
  }

  @Override
  public CartResponse getCart(UUID buyerId) {
    return toResponse(buyerId, readCart(buyerId));
  }

  @Override
  public CartResponse applyCoupon(UUID buyerId, String code) {
    List<CartLine> lines = readCart(buyerId);
    BigDecimal subtotal = subtotal(lines);
    PromotionService.Discount discount = promotionService.apply(code, subtotal);
    redisTemplate.opsForValue().set(COUPON_KEY_PREFIX + buyerId, discount.code(), cartTtl);
    return new CartResponse(
        lines, subtotal, discount.amount(), subtotal.subtract(discount.amount()), discount.code());
  }

  @Override
  public CartResponse removeCoupon(UUID buyerId) {
    redisTemplate.delete(COUPON_KEY_PREFIX + buyerId);
    return toResponse(buyerId, readCart(buyerId));
  }

  @Override
  public void synchronizePrices(UUID buyerId, List<CartLine> expected, List<CartLine> repriced) {
    mutateCartAtomically(
        buyerId,
        current -> {
          if (!current.equals(expected)) {
            throw new ConflictException(
                "CART_CHANGED", "Your cart changed during checkout; please review it again");
          }
          return new ArrayList<>(repriced);
        });
  }

  @Override
  public void clear(UUID buyerId) {
    redisTemplate.delete(List.of(KEY_PREFIX + buyerId, COUPON_KEY_PREFIX + buyerId));
  }

  private ProductVariant resolveVariant(Product product, UUID variantId) {
    if (variantId != null) {
      ProductVariant variant =
          productVariantRepository
              .findDetailedById(variantId)
              .orElseThrow(
                  () ->
                      new ResourceNotFoundException(
                          "VARIANT_NOT_FOUND", "Product variant " + variantId + " does not exist"));
      if (!variant.getProduct().getId().equals(product.getId())) {
        throw new ConflictException(
            "VARIANT_PRODUCT_MISMATCH", "The selected variant does not belong to this product");
      }
      return variant;
    }
    return productVariantRepository
        .findFirstByProductIdAndStockQuantityGreaterThanOrderByPriceAsc(product.getId(), 0)
        .orElseThrow(() -> new ConflictException("OUT_OF_STOCK", "This product is out of stock"));
  }

  private List<CartLine> mergeLine(
      List<CartLine> lines, Product product, ProductVariant variant, int quantity) {
    List<CartLine> result = new ArrayList<>(lines);
    for (int i = 0; i < result.size(); i++) {
      if (variant.getId().equals(result.get(i).variantId())) {
        int newQuantity = result.get(i).quantity() + quantity;
        if (product.getMaxOrderQuantity() != null
            && product.getMaxOrderQuantity() > 0
            && newQuantity > product.getMaxOrderQuantity()) {
          throw new ConflictException(
              "PURCHASE_LIMIT_EXCEEDED",
              "Seller has limited this item to at most "
                  + product.getMaxOrderQuantity()
                  + " units per order");
        }
        if (newQuantity > variant.getStockQuantity()) {
          throw new ConflictException(
              "INSUFFICIENT_STOCK", "Only " + variant.getStockQuantity() + " units are available");
        }
        result.set(
            i,
            result
                .get(i)
                .withQuantity(newQuantity)
                .withInventory(variant.getStockQuantity(), product.getMaxOrderQuantity()));
        return result;
      }
    }
    if (result.size() >= MAX_CART_LINES) {
      throw new ConflictException(
          "CART_LINE_LIMIT", "A cart can contain at most " + MAX_CART_LINES + " unique items");
    }
    String imageUrl = product.getImages().isEmpty() ? null : product.getImages().get(0).getUrl();
    result.add(
        new CartLine(
            product.getId(),
            variant.getId(),
            variant.getSku(),
            product.getTitle(),
            variant.getName(),
            imageUrl,
            variant.getPrice(),
            quantity,
            variant.getStockQuantity(),
            product.getMaxOrderQuantity()));
    return result;
  }

  /**
   * Applies {@code mutator} to the cart under Redis WATCH/MULTI/EXEC optimistic locking, retrying
   * conflicting writes to prevent lost updates across concurrent buyer sessions.
   */
  private List<CartLine> mutateCartAtomically(UUID buyerId, UnaryOperator<List<CartLine>> mutator) {
    String key = KEY_PREFIX + buyerId;

    for (int attempt = 0; attempt < MAX_OPTIMISTIC_LOCK_RETRIES; attempt++) {
      AtomicReference<List<CartLine>> updatedRef = new AtomicReference<>();

      List<Object> transactionResult =
          redisTemplate.execute(
              new SessionCallback<List<Object>>() {
                @Override
                @SuppressWarnings("unchecked")
                public <K, V> List<Object> execute(RedisOperations<K, V> operations) {
                  RedisOperations<String, String> stringOps =
                      (RedisOperations<String, String>) operations;
                  stringOps.watch(key);
                  List<CartLine> current = parse(stringOps.opsForValue().get(key));
                  List<CartLine> updated = mutator.apply(current);
                  updatedRef.set(updated);

                  stringOps.multi();
                  stringOps.opsForValue().set(key, serialize(updated), cartTtl);
                  return stringOps.exec();
                }
              });

      boolean committed = transactionResult != null && !transactionResult.isEmpty();
      if (committed) {
        return updatedRef.get();
      }
    }

    throw new ConflictException(
        "CART_UPDATE_CONFLICT",
        "Could not update your cart due to concurrent changes; please try again");
  }

  private List<CartLine> readCart(UUID buyerId) {
    return parse(redisTemplate.opsForValue().get(KEY_PREFIX + buyerId));
  }

  private List<CartLine> parse(String raw) {
    if (raw == null) {
      return new ArrayList<>();
    }
    try {
      return new ArrayList<>(objectMapper.readValue(raw, CART_LINES_TYPE));
    } catch (JsonProcessingException ex) {
      return new ArrayList<>();
    }
  }

  private String serialize(List<CartLine> lines) {
    try {
      return objectMapper.writeValueAsString(lines);
    } catch (JsonProcessingException ex) {
      throw new IllegalStateException("Failed to serialize cart contents", ex);
    }
  }

  private CartResponse toResponse(UUID buyerId, List<CartLine> lines) {
    BigDecimal subtotal = subtotal(lines);
    String couponCode = redisTemplate.opsForValue().get(COUPON_KEY_PREFIX + buyerId);
    try {
      PromotionService.Discount discount = promotionService.apply(couponCode, subtotal);
      return new CartResponse(
          lines,
          subtotal,
          discount.amount(),
          subtotal.subtract(discount.amount()),
          discount.code());
    } catch (ConflictException ex) {
      redisTemplate.delete(COUPON_KEY_PREFIX + buyerId);
      return new CartResponse(lines, subtotal, BigDecimal.ZERO, subtotal, null);
    }
  }

  private BigDecimal subtotal(List<CartLine> lines) {
    return lines.stream().map(CartLine::lineTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
  }
}
