package com.marketplace.support.controller;

import com.marketplace.support.dto.SupportTicketRequest;
import com.marketplace.support.dto.SupportTicketResponse;
import com.marketplace.support.service.SupportTicketService;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/support/tickets")
public class SupportTicketController {

  private final SupportTicketService ticketService;

  public SupportTicketController(SupportTicketService ticketService) {
    this.ticketService = ticketService;
  }

  @GetMapping
  public Page<SupportTicketResponse> list(
      @AuthenticationPrincipal UUID userId,
      @PageableDefault(
              size = 20,
              sort = {"createdAt", "id"},
              direction = Sort.Direction.DESC)
          Pageable pageable) {
    return ticketService.findByUser(userId, pageable);
  }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public SupportTicketResponse create(
      @AuthenticationPrincipal UUID userId, @Valid @RequestBody SupportTicketRequest request) {
    return ticketService.create(userId, request);
  }
}
