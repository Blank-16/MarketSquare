package com.marketplace.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.marketplace.order.entity.Order;
import com.marketplace.order.entity.OrderStatus;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class OrderFraudHoldTest {

  @Test
  void heldOrderCannotEnterFulfillmentUntilApproved() {
    Order order = confirmedOrder();
    order.placeFulfillmentHold();

    assertThatThrownBy(order::markProcessing)
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("Fraud review");

    order.approveFraudReview();
    order.markProcessing();
    assertThat(order.getStatus()).isEqualTo(OrderStatus.PROCESSING);
  }

  @Test
  void rejectionCancelsTheHeldOrder() {
    Order order = confirmedOrder();
    order.placeFulfillmentHold();

    order.rejectFraudReview();

    assertThat(order.getStatus()).isEqualTo(OrderStatus.CANCELLED);
    assertThat(order.isFulfillmentOnHold()).isFalse();
  }

  private Order confirmedOrder() {
    Order order = new Order(UUID.randomUUID());
    order.confirm();
    return order;
  }
}
