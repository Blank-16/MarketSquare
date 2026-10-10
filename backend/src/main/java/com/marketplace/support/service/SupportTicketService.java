package com.marketplace.support.service;

import com.marketplace.common.exception.OwnershipViolationException;
import com.marketplace.common.exception.ResourceNotFoundException;
import com.marketplace.common.web.PageableSupport;
import com.marketplace.order.repository.OrderRepository;
import com.marketplace.support.dto.SupportTicketReplyRequest;
import com.marketplace.support.dto.SupportTicketRequest;
import com.marketplace.support.dto.SupportTicketResponse;
import com.marketplace.support.entity.SupportTicket;
import com.marketplace.support.repository.SupportTicketRepository;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SupportTicketService {

  private final SupportTicketRepository ticketRepository;
  private final OrderRepository orderRepository;

  public SupportTicketService(
      SupportTicketRepository ticketRepository, OrderRepository orderRepository) {
    this.ticketRepository = ticketRepository;
    this.orderRepository = orderRepository;
  }

  @Transactional
  public SupportTicketResponse create(UUID userId, SupportTicketRequest request) {
    if (request.orderId() != null
        && !orderRepository.existsByIdAndBuyerId(request.orderId(), userId)) {
      throw new OwnershipViolationException("The selected order does not belong to this account");
    }
    SupportTicket ticket =
        new SupportTicket(
            userId, request.orderId(), request.category(), request.subject(), request.message());
    return toResponse(ticketRepository.save(ticket));
  }

  @Transactional(readOnly = true)
  public Page<SupportTicketResponse> findByUser(UUID userId, Pageable pageable) {
    return ticketRepository.findByUserId(userId, safePageable(pageable)).map(this::toResponse);
  }

  @Transactional(readOnly = true)
  public Page<SupportTicketResponse> findAll(Pageable pageable) {
    return ticketRepository.findAll(safePageable(pageable)).map(this::toResponse);
  }

  @Transactional
  public SupportTicketResponse respond(UUID ticketId, SupportTicketReplyRequest request) {
    SupportTicket ticket =
        ticketRepository
            .findById(ticketId)
            .orElseThrow(
                () ->
                    new ResourceNotFoundException(
                        "SUPPORT_TICKET_NOT_FOUND",
                        "Support ticket " + ticketId + " does not exist"));
    ticket.respond(request.response(), request.status());
    return toResponse(ticket);
  }

  private Pageable safePageable(Pageable pageable) {
    return PageableSupport.restrictedSort(
        pageable,
        Set.of("createdAt", "updatedAt", "status", "category"),
        Sort.by(Sort.Direction.DESC, "updatedAt", "id"));
  }

  private SupportTicketResponse toResponse(SupportTicket ticket) {
    return new SupportTicketResponse(
        ticket.getId(),
        ticket.getOrderId(),
        ticket.getCategory().name(),
        ticket.getStatus().name(),
        ticket.getSubject(),
        ticket.getMessage(),
        ticket.getAdminResponse(),
        ticket.getCreatedAt(),
        ticket.getUpdatedAt());
  }
}
