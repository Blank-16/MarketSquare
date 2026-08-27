package com.marketplace.administration.controller;

import com.marketplace.administration.audit.AdminRequestContextFactory;
import com.marketplace.administration.dto.AdministratorActionRequest;
import com.marketplace.administration.dto.AdministratorResponse;
import com.marketplace.administration.service.AdministratorLifecycleService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/platform/administrators")
@PreAuthorize(
    "hasAuthority(T(com.marketplace.auth.security.StaffPermission).ADMINISTRATORS_MANAGE.authority())")
public class PlatformAdministratorController {

  private final AdministratorLifecycleService lifecycleService;
  private final AdminRequestContextFactory contextFactory;

  public PlatformAdministratorController(
      AdministratorLifecycleService lifecycleService, AdminRequestContextFactory contextFactory) {
    this.lifecycleService = lifecycleService;
    this.contextFactory = contextFactory;
  }

  @GetMapping
  public Page<AdministratorResponse> list(@PageableDefault(size = 30) Pageable pageable) {
    return lifecycleService.findAll(pageable);
  }

  @PostMapping("/{administratorId}/disable")
  public AdministratorResponse disable(
      @AuthenticationPrincipal UUID actorUserId,
      @PathVariable UUID administratorId,
      @Valid @RequestBody AdministratorActionRequest request,
      HttpServletRequest httpRequest) {
    return lifecycleService.disable(
        administratorId, contextFactory.action(actorUserId, request.reason(), httpRequest));
  }

  @PostMapping("/{administratorId}/reactivate")
  public AdministratorResponse reactivate(
      @AuthenticationPrincipal UUID actorUserId,
      @PathVariable UUID administratorId,
      @Valid @RequestBody AdministratorActionRequest request,
      HttpServletRequest httpRequest) {
    return lifecycleService.reactivate(
        administratorId, contextFactory.action(actorUserId, request.reason(), httpRequest));
  }
}
