package com.marketplace.support;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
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
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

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
}
