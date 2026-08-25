package com.marketplace.seller.controller;

import com.marketplace.seller.dto.SellerRegistrationRequest;
import com.marketplace.seller.dto.SellerResponse;
import com.marketplace.seller.service.SellerService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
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
  public SellerResponse register(
      @AuthenticationPrincipal UUID userId, @Valid @RequestBody SellerRegistrationRequest request) {
    return sellerService.register(userId, request);
  }

  @GetMapping("/me")
  public SellerResponse me(@AuthenticationPrincipal UUID userId) {
    return sellerService.getByUserId(userId);
  }

  @GetMapping
  public Page<SellerResponse> listApproved(
      @PageableDefault(
              size = 24,
              sort = "averageRating",
              direction = org.springframework.data.domain.Sort.Direction.DESC)
          Pageable pageable) {
    return sellerService.findApproved(pageable);
  }

  @GetMapping("/{id}")
  public SellerResponse getById(@PathVariable UUID id) {
    return sellerService.getById(id);
  }
}
