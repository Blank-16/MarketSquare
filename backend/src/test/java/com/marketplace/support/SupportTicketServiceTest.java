package com.marketplace.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.marketplace.common.exception.OwnershipViolationException;
import com.marketplace.order.repository.OrderRepository;
import com.marketplace.support.dto.SupportTicketRequest;
import com.marketplace.support.entity.SupportCategory;
import com.marketplace.support.repository.SupportTicketRepository;
import com.marketplace.support.service.SupportTicketService;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

@ExtendWith(MockitoExtension.class)
class SupportTicketServiceTest {

  @Mock private SupportTicketRepository ticketRepository;
  @Mock private OrderRepository orderRepository;

  private SupportTicketService ticketService;

  @BeforeEach
  void setUp() {
    ticketService = new SupportTicketService(ticketRepository, orderRepository);
  }

  @Test
  void create_rejectsOrderOwnedByAnotherAccount() {
    UUID userId = UUID.randomUUID();
    UUID orderId = UUID.randomUUID();
    when(orderRepository.existsByIdAndBuyerId(orderId, userId)).thenReturn(false);

    assertThatThrownBy(
            () ->
                ticketService.create(
                    userId,
                    new SupportTicketRequest(
                        SupportCategory.ORDER,
                        orderId,
                        "Delivery question",
                        "Where is this order?")))
        .isInstanceOf(OwnershipViolationException.class);
  }

  @Test
  void create_persistsAccountLinkedRequest() {
    UUID userId = UUID.randomUUID();
    when(ticketRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

    var response =
        ticketService.create(
            userId,
            new SupportTicketRequest(
                SupportCategory.ACCOUNT, null, "Account question", "Help with my profile"));

    assertThat(response.category()).isEqualTo("ACCOUNT");
    assertThat(response.status()).isEqualTo("OPEN");
    assertThat(response.subject()).isEqualTo("Account question");
  }

  @Test
  void findByUser_withoutAClientSortListsRecentlyUpdatedTicketsFirstWithAStableTiebreak() {
    UUID userId = UUID.randomUUID();
    when(ticketRepository.findByUserId(any(), any())).thenReturn(Page.empty());

    ticketService.findByUser(userId, PageRequest.of(0, 20));

    ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
    verify(ticketRepository).findByUserId(any(), pageable.capture());
    assertThat(pageable.getValue().getSort())
        .isEqualTo(Sort.by(Sort.Direction.DESC, "updatedAt", "id"));
  }

  @Test
  void findAll_dropsSortPropertiesOutsideTheContractAndFallsBackToTheDefault() {
    when(ticketRepository.findAll(any(Pageable.class))).thenReturn(Page.empty());

    ticketService.findAll(PageRequest.of(0, 30, Sort.by("passwordHash")));

    ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
    verify(ticketRepository).findAll(pageable.capture());
    assertThat(pageable.getValue().getSort())
        .isEqualTo(Sort.by(Sort.Direction.DESC, "updatedAt", "id"));
  }
}
