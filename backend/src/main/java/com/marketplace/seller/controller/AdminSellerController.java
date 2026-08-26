package com.marketplace.seller.controller;

import com.marketplace.seller.dto.SellerResponse;
import com.marketplace.seller.service.SellerService;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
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

  @GetMapping
  @PreAuthorize(
      "hasAuthority(T(com.marketplace.auth.security.StaffPermission).SELLERS_READ.authority())")
  public Page<SellerResponse> list(@PageableDefault(size = 30) Pageable pageable) {
    return sellerService.findAll(pageable);
  }

  @PostMapping("/{sellerId}/approve")
  @PreAuthorize(
      "hasAuthority(T(com.marketplace.auth.security.StaffPermission).SELLERS_MANAGE.authority())")
  public ResponseEntity<Void> approve(@PathVariable UUID sellerId) {
    sellerService.approve(sellerId);
    return ResponseEntity.noContent().build();
  }

  @PostMapping("/{sellerId}/suspend")
  @PreAuthorize(
      "hasAuthority(T(com.marketplace.auth.security.StaffPermission).SELLERS_MANAGE.authority())")
  public ResponseEntity<Void> suspend(@PathVariable UUID sellerId) {
    sellerService.suspend(sellerId);
    return ResponseEntity.noContent().build();
  }
}
