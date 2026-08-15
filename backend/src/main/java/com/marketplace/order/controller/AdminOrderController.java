package com.marketplace.order.controller;

import com.marketplace.order.service.OrderService;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/orders")
public class AdminOrderController {

    private final OrderService orderService;

    public AdminOrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping("/{id}/deliver")
    public ResponseEntity<Void> markDelivered(@PathVariable UUID id) {
        orderService.markDelivered(id);
        return ResponseEntity.noContent().build();
    }
}
