package com.marketplace.order.controller;

import com.marketplace.order.dto.OrderResponse;
import com.marketplace.order.service.OrderService;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/seller/orders")
public class SellerOrderController {

  private final OrderService orderService;

  public SellerOrderController(OrderService orderService) {
    this.orderService = orderService;
  }

  @GetMapping
  public Page<OrderResponse> list(
      @AuthenticationPrincipal UUID sellerUserId, @PageableDefault(size = 30) Pageable pageable) {
    return orderService.findBySeller(sellerUserId, pageable);
  }
}
