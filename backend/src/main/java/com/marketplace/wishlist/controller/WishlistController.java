package com.marketplace.wishlist.controller;

import com.marketplace.wishlist.dto.WishlistItemResponse;
import com.marketplace.wishlist.service.WishlistService;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/wishlist")
public class WishlistController {

    private final WishlistService wishlistService;

    public WishlistController(WishlistService wishlistService) {
        this.wishlistService = wishlistService;
    }

    @GetMapping
    public List<WishlistItemResponse> list(@AuthenticationPrincipal UUID buyerId) {
        return wishlistService.list(buyerId);
    }

    @PostMapping("/{productId}")
    public List<WishlistItemResponse> add(@AuthenticationPrincipal UUID buyerId, @PathVariable UUID productId) {
        return wishlistService.add(buyerId, productId);
    }

    @DeleteMapping("/{productId}")
    public List<WishlistItemResponse> remove(@AuthenticationPrincipal UUID buyerId, @PathVariable UUID productId) {
        return wishlistService.remove(buyerId, productId);
    }
}
