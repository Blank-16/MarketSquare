package com.marketplace.administration.controller;

import com.marketplace.administration.audit.AdminRequestContextFactory;
import com.marketplace.administration.dto.AdminInvitationCreatedResponse;
import com.marketplace.administration.dto.AdminInvitationRequest;
import com.marketplace.administration.dto.AdminInvitationResponse;
import com.marketplace.administration.dto.AdministratorActionRequest;
import com.marketplace.administration.service.AdminInvitationService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/platform/admin-invitations")
@PreAuthorize(
    "hasAuthority(T(com.marketplace.auth.security.StaffPermission).ADMINISTRATORS_MANAGE.authority())")
public class PlatformInvitationController {

  private final AdminInvitationService invitationService;
  private final AdminRequestContextFactory contextFactory;

  public PlatformInvitationController(
      AdminInvitationService invitationService, AdminRequestContextFactory contextFactory) {
    this.invitationService = invitationService;
    this.contextFactory = contextFactory;
  }

  @GetMapping
  public Page<AdminInvitationResponse> list(@PageableDefault(size = 30) Pageable pageable) {
    return invitationService.findAll(pageable);
  }

  @PostMapping
  public ResponseEntity<AdminInvitationCreatedResponse> invite(
      @AuthenticationPrincipal UUID actorUserId,
      @Valid @RequestBody AdminInvitationRequest request,
      HttpServletRequest httpRequest) {
    AdminInvitationCreatedResponse response =
        invitationService.invite(
            contextFactory.action(actorUserId, request.reason(), httpRequest), request);
    return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(response);
  }

  @PostMapping("/{invitationId}/revoke")
  public ResponseEntity<Void> revoke(
      @AuthenticationPrincipal UUID actorUserId,
      @PathVariable UUID invitationId,
      @Valid @RequestBody AdministratorActionRequest request,
      HttpServletRequest httpRequest) {
    invitationService.revoke(
        invitationId, contextFactory.action(actorUserId, request.reason(), httpRequest));
    return ResponseEntity.noContent().build();
  }
}
