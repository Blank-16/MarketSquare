package com.marketplace.support.controller;

import com.marketplace.support.dto.SupportTicketReplyRequest;
import com.marketplace.support.dto.SupportTicketResponse;
import com.marketplace.support.service.SupportTicketService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/support/tickets")
public class AdminSupportTicketController {

  private final SupportTicketService ticketService;

  public AdminSupportTicketController(SupportTicketService ticketService) {
    this.ticketService = ticketService;
  }

  @GetMapping
  @PreAuthorize(
      "hasAuthority(T(com.marketplace.auth.security.StaffPermission).SUPPORT_READ.authority())")
  public Page<SupportTicketResponse> list(
      @PageableDefault(
              size = 30,
              sort = {"createdAt", "id"},
              direction = Sort.Direction.DESC)
          Pageable pageable) {
    return ticketService.findAll(pageable);
  }

  @PatchMapping("/{ticketId}")
  @PreAuthorize(
      "hasAuthority(T(com.marketplace.auth.security.StaffPermission).SUPPORT_MANAGE.authority())")
  public SupportTicketResponse respond(
      @PathVariable UUID ticketId, @Valid @RequestBody SupportTicketReplyRequest request) {
    return ticketService.respond(ticketId, request);
  }
}
