package com.marketplace.payment.controller;

import com.marketplace.payment.dto.PaymentDriftReport;
import com.marketplace.payment.service.PaymentDriftService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/payments")
public class AdminPaymentDriftController {

  private final PaymentDriftService driftService;

  public AdminPaymentDriftController(PaymentDriftService driftService) {
    this.driftService = driftService;
  }

  @GetMapping("/drift")
  @PreAuthorize(
      "hasAuthority(T(com.marketplace.auth.security.StaffPermission).ORDERS_READ.authority())")
  public PaymentDriftReport drift() {
    return driftService.report();
  }
}
