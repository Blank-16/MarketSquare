package com.marketplace.order.controller;

import com.marketplace.order.dto.OrderResponse;
import com.marketplace.order.service.OrderService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/orders")
public class AdminOrderController {

  public record ShipmentRequest(@NotBlank @Size(max = 120) String trackingNumber) {}

  private final OrderService orderService;

  public AdminOrderController(OrderService orderService) {
    this.orderService = orderService;
  }

  @GetMapping
  @PreAuthorize(
      "hasAuthority(T(com.marketplace.auth.security.StaffPermission).ORDERS_READ.authority())")
  public Page<OrderResponse> list(
      @PageableDefault(
              size = 30,
              sort = {"createdAt", "id"},
              direction = Sort.Direction.DESC)
          Pageable pageable) {
    return orderService.findAll(pageable);
  }

  @PostMapping("/{id}/deliver")
  @PreAuthorize(
      "hasAuthority(T(com.marketplace.auth.security.StaffPermission).ORDERS_MANAGE.authority())")
  public ResponseEntity<Void> markDelivered(@PathVariable UUID id) {
    orderService.markDelivered(id);
    return ResponseEntity.noContent().build();
  }

  @PostMapping("/{id}/process")
  @PreAuthorize(
      "hasAuthority(T(com.marketplace.auth.security.StaffPermission).ORDERS_MANAGE.authority())")
  public ResponseEntity<Void> markProcessing(@PathVariable UUID id) {
    orderService.markProcessing(id);
    return ResponseEntity.noContent().build();
  }

  @PostMapping("/{id}/ship")
  @PreAuthorize(
      "hasAuthority(T(com.marketplace.auth.security.StaffPermission).ORDERS_MANAGE.authority())")
  public ResponseEntity<Void> markShipped(
      @PathVariable UUID id, @Valid @RequestBody ShipmentRequest request) {
    orderService.markShipped(id, request.trackingNumber());
    return ResponseEntity.noContent().build();
  }

  @PostMapping("/{id}/returns/accept")
  @PreAuthorize(
      "hasAuthority(T(com.marketplace.auth.security.StaffPermission).ORDERS_MANAGE.authority())")
  public ResponseEntity<Void> acceptReturn(@PathVariable UUID id) {
    orderService.acceptReturn(id);
    return ResponseEntity.noContent().build();
  }

  @PostMapping("/{id}/refund")
  @PreAuthorize(
      "hasAuthority(T(com.marketplace.auth.security.StaffPermission).ORDERS_MANAGE.authority())")
  public ResponseEntity<Void> refund(@PathVariable UUID id) {
    orderService.refund(id);
    return ResponseEntity.noContent().build();
  }
}
