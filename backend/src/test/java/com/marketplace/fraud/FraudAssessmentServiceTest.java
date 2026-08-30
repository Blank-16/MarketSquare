package com.marketplace.fraud;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.marketplace.fraud.entity.FraudReview;
import com.marketplace.fraud.policy.FraudAssessment;
import com.marketplace.fraud.policy.FraudRiskContext;
import com.marketplace.fraud.policy.FraudRiskContextFactory;
import com.marketplace.fraud.policy.FraudRiskPolicy;
import com.marketplace.fraud.policy.FraudSignal;
import com.marketplace.fraud.policy.FraudSignalCode;
import com.marketplace.fraud.repository.FraudReviewRepository;
import com.marketplace.fraud.repository.FraudReviewSignalRepository;
import com.marketplace.fraud.service.FraudAssessmentService;
import com.marketplace.order.entity.Order;
import java.lang.reflect.Field;
import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class FraudAssessmentServiceTest {

  @Mock private FraudRiskContextFactory contextFactory;
  @Mock private FraudRiskPolicy riskPolicy;
  @Mock private FraudReviewRepository reviewRepository;
  @Mock private FraudReviewSignalRepository signalRepository;

  private FraudAssessmentService service;

  @BeforeEach
  void setUp() {
    service =
        new FraudAssessmentService(contextFactory, riskPolicy, reviewRepository, signalRepository);
  }

  @Test
  void flaggedCapturePersistsEvidenceAndPlacesFulfillmentOnHold() throws Exception {
    Order order = confirmedOrder();
    FraudRiskContext context =
        new FraudRiskContext(new BigDecimal("600.00"), null, Duration.ofDays(2), 1, 2);
    FraudSignal signal =
        new FraudSignal(FraudSignalCode.HIGH_ORDER_VALUE, 55, "Order total is at least 500.00");
    FraudReview savedReview = new FraudReview(order.getId(), "rules-v1", 55);
    setId(savedReview, UUID.randomUUID());
    when(contextFactory.create(order)).thenReturn(context);
    when(riskPolicy.assess(context))
        .thenReturn(new FraudAssessment("rules-v1", 55, 50, List.of(signal)));
    when(reviewRepository.saveAndFlush(any(FraudReview.class))).thenReturn(savedReview);

    assertThat(service.assessCapturedOrder(order)).isTrue();

    assertThat(order.isFulfillmentOnHold()).isTrue();
    verify(signalRepository).saveAll(any());
  }

  @Test
  void ordinaryCaptureDoesNotCreateAReview() throws Exception {
    Order order = confirmedOrder();
    FraudRiskContext context =
        new FraudRiskContext(new BigDecimal("30.00"), null, Duration.ofDays(30), 2, 1);
    when(contextFactory.create(order)).thenReturn(context);
    when(riskPolicy.assess(context)).thenReturn(new FraudAssessment("rules-v1", 0, 50, List.of()));

    assertThat(service.assessCapturedOrder(order)).isFalse();

    assertThat(order.isFulfillmentOnHold()).isFalse();
    verify(reviewRepository, never()).saveAndFlush(any());
  }

  private Order confirmedOrder() throws Exception {
    Order order = new Order(UUID.randomUUID());
    setId(order, UUID.randomUUID());
    order.confirm();
    return order;
  }

  private void setId(Object target, UUID id) throws Exception {
    Field field = target.getClass().getDeclaredField("id");
    field.setAccessible(true);
    field.set(target, id);
  }
}
