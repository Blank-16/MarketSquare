package com.marketplace.order;

import static org.assertj.core.api.Assertions.assertThat;

import com.marketplace.order.entity.Order;
import java.lang.reflect.Field;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class OrderReturnPolicyTest {

  @Test
  void requestReturn_acceptsDeliveredOrderWithinThirtyDays() {
    Order order = deliveredOrder();
    Instant requestedAt = order.getDeliveredAt().plus(30, ChronoUnit.DAYS);

    assertThat(order.canRequestReturn(requestedAt)).isTrue();
    assertThat(order.requestReturn(requestedAt)).isTrue();
  }

  @Test
  void requestReturn_rejectsDeliveredOrderAfterThirtyDays() throws Exception {
    Order order = deliveredOrder();
    Instant deliveredAt = Instant.now().minus(31, ChronoUnit.DAYS);
    setField(order, "deliveredAt", deliveredAt);

    assertThat(order.canRequestReturn(Instant.now())).isFalse();
    assertThat(order.requestReturn(Instant.now())).isFalse();
    assertThat(order.getReturnEligibleUntil()).isEqualTo(deliveredAt.plus(30, ChronoUnit.DAYS));
  }

  private Order deliveredOrder() {
    Order order = new Order(UUID.randomUUID());
    order.confirm();
    order.markDelivered();
    return order;
  }

  private void setField(Order order, String fieldName, Object value) throws Exception {
    Field field = Order.class.getDeclaredField(fieldName);
    field.setAccessible(true);
    field.set(order, value);
  }
}
