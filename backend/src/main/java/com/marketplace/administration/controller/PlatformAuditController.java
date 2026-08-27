package com.marketplace.administration.controller;

import com.marketplace.administration.dto.AdminAuditResponse;
import com.marketplace.administration.service.AdminAuditQueryService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/platform/audit-events")
@PreAuthorize(
    "hasAuthority(T(com.marketplace.auth.security.StaffPermission).AUDIT_READ.authority())")
public class PlatformAuditController {

  private final AdminAuditQueryService auditQueryService;

  public PlatformAuditController(AdminAuditQueryService auditQueryService) {
    this.auditQueryService = auditQueryService;
  }

  @GetMapping
  public Page<AdminAuditResponse> list(@PageableDefault(size = 50) Pageable pageable) {
    return auditQueryService.findAll(pageable);
  }
}
