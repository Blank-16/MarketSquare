package com.marketplace.seller.controller;

import com.marketplace.seller.dto.SellerRegistrationRequest;
import com.marketplace.seller.dto.SellerResponse;
import com.marketplace.seller.service.SellerService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/sellers")
public class SellerController {

    private final SellerService sellerService;

    public SellerController(SellerService sellerService) {
        this.sellerService = sellerService;
    }

    @PostMapping("/register")
    public SellerResponse register(@AuthenticationPrincipal UUID userId, @Valid @RequestBody SellerRegistrationRequest request) {
        return sellerService.register(userId, request);
    }

    @GetMapping("/me")
    public SellerResponse me(@AuthenticationPrincipal UUID userId) {
        return sellerService.getByUserId(userId);
    }

    @GetMapping("/{id}")
    public SellerResponse getById(@PathVariable UUID id) {
        return sellerService.getById(id);
    }

    /**
     * Product listings only carry the owning user's id (see DESIGN.md on seller identity), so the
     * storefront link on a product page resolves through this rather than the seller's own {id}.
     */
    @GetMapping("/by-user/{userId}")
    public SellerResponse getByUserId(@PathVariable UUID userId) {
        return sellerService.getByUserId(userId);
    }
}
