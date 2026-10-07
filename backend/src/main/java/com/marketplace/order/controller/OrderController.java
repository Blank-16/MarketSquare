package com.marketplace.order.controller;

import com.marketplace.order.dto.CheckoutRequest;
import com.marketplace.order.dto.OrderResponse;
import com.marketplace.order.entity.OrderStatus;
import com.marketplace.order.service.OrderService;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/orders")
public class OrderController {

  private final OrderService orderService;

  public OrderController(OrderService orderService) {
    this.orderService = orderService;
  }

  @PostMapping
  public OrderResponse checkout(
      @AuthenticationPrincipal UUID buyerId,
      @RequestBody(required = false) CheckoutRequest request) {
    return orderService.checkout(buyerId, request);
  }

  @GetMapping("/{id}")
  public OrderResponse getById(@PathVariable UUID id, @AuthenticationPrincipal UUID buyerId) {
    return orderService.getById(id, buyerId);
  }

  @GetMapping
  public Page<OrderResponse> list(
      @AuthenticationPrincipal UUID buyerId,
      @RequestParam(required = false) OrderStatus status,
      @PageableDefault(
              size = 20,
              sort = {"createdAt", "id"},
              direction = Sort.Direction.DESC)
          Pageable pageable) {
    return orderService.findByBuyer(buyerId, status, pageable);
  }

  @PostMapping("/{id}/cancel")
  public ResponseEntity<Void> cancel(@PathVariable UUID id, @AuthenticationPrincipal UUID buyerId) {
    orderService.cancel(id, buyerId);
    return ResponseEntity.noContent().build();
  }

  @PostMapping("/{id}/returns")
  public ResponseEntity<Void> requestReturn(
      @PathVariable UUID id, @AuthenticationPrincipal UUID buyerId) {
    orderService.requestReturn(id, buyerId);
    return ResponseEntity.accepted().build();
  }
}
