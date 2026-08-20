package com.marketplace.cart.controller;

import com.marketplace.cart.dto.CartItemRequest;
import com.marketplace.cart.dto.CartQuantityRequest;
import com.marketplace.cart.dto.CartResponse;
import com.marketplace.cart.dto.CouponRequest;
import com.marketplace.cart.service.CartService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/cart")
public class CartController {

  private final CartService cartService;

  public CartController(CartService cartService) {
    this.cartService = cartService;
  }

  @GetMapping
  public CartResponse getCart(@AuthenticationPrincipal UUID buyerId) {
    return cartService.getCart(buyerId);
  }

  @PostMapping("/items")
  public CartResponse addItem(
      @AuthenticationPrincipal UUID buyerId, @Valid @RequestBody CartItemRequest request) {
    return cartService.addItem(
        buyerId, request.productId(), request.variantId(), request.quantity());
  }

  @DeleteMapping("/items/{lineId}")
  public CartResponse removeItem(@AuthenticationPrincipal UUID buyerId, @PathVariable UUID lineId) {
    return cartService.removeItem(buyerId, lineId);
  }

  @PutMapping("/items/{lineId}")
  public CartResponse updateQuantity(
      @AuthenticationPrincipal UUID buyerId,
      @PathVariable UUID lineId,
      @Valid @RequestBody CartQuantityRequest request) {
    return cartService.updateQuantity(buyerId, lineId, request.quantity());
  }

  @PostMapping("/coupon")
  public CartResponse applyCoupon(
      @AuthenticationPrincipal UUID buyerId, @Valid @RequestBody CouponRequest request) {
    return cartService.applyCoupon(buyerId, request.code());
  }

  @DeleteMapping("/coupon")
  public CartResponse removeCoupon(@AuthenticationPrincipal UUID buyerId) {
    return cartService.removeCoupon(buyerId);
  }
}
