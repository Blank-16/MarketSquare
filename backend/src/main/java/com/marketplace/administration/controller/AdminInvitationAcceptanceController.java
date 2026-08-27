package com.marketplace.administration.controller;

import com.marketplace.administration.audit.AdminRequestContextFactory;
import com.marketplace.administration.dto.AdminInvitationAcceptRequest;
import com.marketplace.administration.service.AdminInvitationService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth/admin-invitations")
public class AdminInvitationAcceptanceController {

  private final AdminInvitationService invitationService;
  private final AdminRequestContextFactory contextFactory;

  public AdminInvitationAcceptanceController(
      AdminInvitationService invitationService, AdminRequestContextFactory contextFactory) {
    this.invitationService = invitationService;
    this.contextFactory = contextFactory;
  }

  @PostMapping("/accept")
  public ResponseEntity<Void> accept(
      @Valid @RequestBody AdminInvitationAcceptRequest request, HttpServletRequest httpRequest) {
    invitationService.accept(request, contextFactory.metadata(httpRequest));
    return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
  }
}
