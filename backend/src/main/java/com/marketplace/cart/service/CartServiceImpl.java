package com.marketplace.cart.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.marketplace.cart.dto.CartLine;
import com.marketplace.cart.dto.CartResponse;
import com.marketplace.catalog.entity.Product;
import com.marketplace.catalog.entity.ProductStatus;
import com.marketplace.catalog.repository.ProductRepository;
import com.marketplace.common.exception.ConflictException;
import com.marketplace.common.exception.ResourceNotFoundException;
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
    private static final TypeReference<List<CartLine>> CART_LINES_TYPE = new TypeReference<>() {};
    private static final int MAX_OPTIMISTIC_LOCK_RETRIES = 5;

    private final StringRedisTemplate redisTemplate;
    private final ProductRepository productRepository;
    private final ObjectMapper objectMapper;
    private final Duration cartTtl;

    public CartServiceImpl(
            StringRedisTemplate redisTemplate,
            ProductRepository productRepository,
            ObjectMapper objectMapper,
            @Value("${marketplace.cart.ttl-minutes}") long cartTtlMinutes) {
        this.redisTemplate = redisTemplate;
        this.productRepository = productRepository;
        this.objectMapper = objectMapper;
        this.cartTtl = Duration.ofMinutes(cartTtlMinutes);
    }

    @Override
    public CartResponse addItem(UUID buyerId, UUID productId, int quantity) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("PRODUCT_NOT_FOUND", "Product " + productId + " does not exist"));
        if (product.getStatus() != ProductStatus.PUBLISHED) {
            throw new ConflictException("PRODUCT_NOT_AVAILABLE", "Product " + productId + " is not currently available");
        }
        List<CartLine> updated = mutateCartAtomically(buyerId, current -> mergeLine(current, product, quantity));
        return toResponse(updated);
    }

    @Override
    public CartResponse removeItem(UUID buyerId, UUID productId) {
        List<CartLine> updated = mutateCartAtomically(buyerId, current -> {
            List<CartLine> result = new ArrayList<>(current);
            result.removeIf(line -> line.productId().equals(productId));
            return result;
        });
        return toResponse(updated);
    }

    @Override
    public CartResponse getCart(UUID buyerId) {
        return toResponse(readCart(buyerId));
    }

    @Override
    public void clear(UUID buyerId) {
        redisTemplate.delete(KEY_PREFIX + buyerId);
    }

    private List<CartLine> mergeLine(List<CartLine> lines, Product product, int quantity) {
        List<CartLine> result = new ArrayList<>(lines);
        for (int i = 0; i < result.size(); i++) {
            if (result.get(i).productId().equals(product.getId())) {
                result.set(i, result.get(i).withQuantity(result.get(i).quantity() + quantity));
                return result;
            }
        }
        result.add(new CartLine(product.getId(), product.getTitle(), product.getPrice(), quantity));
        return result;
    }

    /**
     * Applies {@code mutator} to the cart under Redis WATCH/MULTI/EXEC optimistic locking, retrying
     * on a conflicting concurrent write (e.g. the same buyer adding to cart from two tabs at once).
     * Without this, a plain read-modify-write against Redis silently drops whichever write loses
     * the race — this was a real bug in the first version of this service.
     */
    private List<CartLine> mutateCartAtomically(UUID buyerId, UnaryOperator<List<CartLine>> mutator) {
        String key = KEY_PREFIX + buyerId;

        for (int attempt = 0; attempt < MAX_OPTIMISTIC_LOCK_RETRIES; attempt++) {
            AtomicReference<List<CartLine>> updatedRef = new AtomicReference<>();

            List<Object> transactionResult = redisTemplate.execute(new SessionCallback<List<Object>>() {
                @Override
                @SuppressWarnings("unchecked")
                public <K, V> List<Object> execute(RedisOperations<K, V> operations) {
                    RedisOperations<String, String> stringOps = (RedisOperations<String, String>) operations;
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
                "CART_UPDATE_CONFLICT", "Could not update your cart due to concurrent changes; please try again");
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

    private CartResponse toResponse(List<CartLine> lines) {
        BigDecimal total = lines.stream().map(CartLine::lineTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new CartResponse(lines, total);
    }
}
