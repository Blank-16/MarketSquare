package com.marketplace.fraud;

import static org.assertj.core.api.Assertions.assertThat;

import com.marketplace.fraud.policy.FraudAssessment;
import com.marketplace.fraud.policy.FraudRiskContext;
import com.marketplace.fraud.policy.FraudRiskPolicy;
import com.marketplace.fraud.policy.FraudSignalCode;
import com.marketplace.order.entity.ShippingMethod;
import java.math.BigDecimal;
import java.time.Duration;
import org.junit.jupiter.api.Test;

class FraudRiskPolicyTest {

  private final FraudRiskPolicy policy = new FraudRiskPolicy(50, new BigDecimal("500.00"), 24, 8);

  @Test
  void highValueOrderRequiresReviewWithoutOtherSignals() {
    FraudAssessment assessment =
        policy.assess(
            new FraudRiskContext(
                new BigDecimal("500.00"), ShippingMethod.STANDARD, Duration.ofDays(60), 4, 1));

    assertThat(assessment.requiresReview()).isTrue();
    assertThat(assessment.score()).isEqualTo(55);
    assertThat(assessment.signals())
        .extracting(signal -> signal.code())
        .containsExactly(FraudSignalCode.HIGH_ORDER_VALUE);
  }

  @Test
  void combinedNewAccountAndExpressSignalsRequireReview() {
    FraudAssessment assessment =
        policy.assess(
            new FraudRiskContext(
                new BigDecimal("80.00"), ShippingMethod.EXPRESS, Duration.ofHours(2), 0, 2));

    assertThat(assessment.requiresReview()).isTrue();
    assertThat(assessment.score()).isEqualTo(55);
    assertThat(assessment.signals())
        .extracting(signal -> signal.code())
        .containsExactly(
            FraudSignalCode.NEW_ACCOUNT,
            FraudSignalCode.EXPRESS_SHIPPING,
            FraudSignalCode.FIRST_COMPLETED_ORDER);
  }

  @Test
  void establishedLowValueBuyerDoesNotRequireReview() {
    FraudAssessment assessment =
        policy.assess(
            new FraudRiskContext(
                new BigDecimal("80.00"), ShippingMethod.STANDARD, Duration.ofDays(30), 3, 2));

    assertThat(assessment.requiresReview()).isFalse();
    assertThat(assessment.score()).isZero();
    assertThat(assessment.signals()).isEmpty();
  }

  @Test
  void scoreIsCappedAtOneHundred() {
    FraudAssessment assessment =
        policy.assess(
            new FraudRiskContext(
                new BigDecimal("900.00"), ShippingMethod.EXPRESS, Duration.ofMinutes(2), 0, 12));

    assertThat(assessment.score()).isEqualTo(100);
  }
}
