package com.marketplace.seller.controller;

import com.marketplace.seller.service.SellerService;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/sellers")
public class AdminSellerController {

    private final SellerService sellerService;

    public AdminSellerController(SellerService sellerService) {
        this.sellerService = sellerService;
    }

    @PostMapping("/{sellerId}/approve")
    public ResponseEntity<Void> approve(@PathVariable UUID sellerId) {
        sellerService.approve(sellerId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{sellerId}/suspend")
    public ResponseEntity<Void> suspend(@PathVariable UUID sellerId) {
        sellerService.suspend(sellerId);
        return ResponseEntity.noContent().build();
    }
}
