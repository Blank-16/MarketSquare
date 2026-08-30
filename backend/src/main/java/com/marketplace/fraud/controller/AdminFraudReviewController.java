package com.marketplace.fraud.controller;

import com.marketplace.administration.audit.AdminRequestContextFactory;
import com.marketplace.fraud.dto.FraudReviewDecisionRequest;
import com.marketplace.fraud.dto.FraudReviewResponse;
import com.marketplace.fraud.entity.FraudReviewStatus;
import com.marketplace.fraud.service.FraudReviewDecisionService;
import com.marketplace.fraud.service.FraudReviewQueryService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/fraud-reviews")
@PreAuthorize(
    "hasAuthority(T(com.marketplace.auth.security.StaffPermission).FRAUD_READ.authority())")
public class AdminFraudReviewController {

  private final FraudReviewQueryService queryService;
  private final FraudReviewDecisionService decisionService;
  private final AdminRequestContextFactory contextFactory;

  public AdminFraudReviewController(
      FraudReviewQueryService queryService,
      FraudReviewDecisionService decisionService,
      AdminRequestContextFactory contextFactory) {
    this.queryService = queryService;
    this.decisionService = decisionService;
    this.contextFactory = contextFactory;
  }

  @GetMapping
  public Page<FraudReviewResponse> list(
      @RequestParam(defaultValue = "PENDING") FraudReviewStatus status,
      @PageableDefault(size = 30) Pageable pageable) {
    return queryService.find(status, pageable);
  }

  @GetMapping("/refund-retries")
  public Page<FraudReviewResponse> listRefundRetries(
      @PageableDefault(size = 30) Pageable pageable) {
    return queryService.findRefundRetries(pageable);
  }

  @PostMapping("/{reviewId}/approve")
  @PreAuthorize(
      "hasAuthority(T(com.marketplace.auth.security.StaffPermission).FRAUD_MANAGE.authority())")
  public ResponseEntity<Void> approve(
      @AuthenticationPrincipal UUID actorUserId,
      @PathVariable UUID reviewId,
      @Valid @RequestBody FraudReviewDecisionRequest request,
      HttpServletRequest httpRequest) {
    decisionService.approve(
        reviewId, contextFactory.action(actorUserId, request.reason(), httpRequest));
    return ResponseEntity.noContent().build();
  }

  @PostMapping("/{reviewId}/reject")
  @PreAuthorize(
      "hasAuthority(T(com.marketplace.auth.security.StaffPermission).FRAUD_MANAGE.authority())")
  public ResponseEntity<Void> reject(
      @AuthenticationPrincipal UUID actorUserId,
      @PathVariable UUID reviewId,
      @Valid @RequestBody FraudReviewDecisionRequest request,
      HttpServletRequest httpRequest) {
    decisionService.reject(
        reviewId, contextFactory.action(actorUserId, request.reason(), httpRequest));
    return ResponseEntity.noContent().build();
  }
}
