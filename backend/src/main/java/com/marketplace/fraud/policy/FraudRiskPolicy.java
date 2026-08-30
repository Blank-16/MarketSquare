package com.marketplace.fraud.policy;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class FraudRiskPolicy {

  static final String POLICY_VERSION = "rules-v1";

  private final int reviewThreshold;
  private final BigDecimal highValueThreshold;
  private final Duration newAccountWindow;
  private final int highQuantityThreshold;

  public FraudRiskPolicy(
      @Value("${marketplace.fraud.review-threshold:50}") int reviewThreshold,
      @Value("${marketplace.fraud.high-value-threshold:500.00}") BigDecimal highValueThreshold,
      @Value("${marketplace.fraud.new-account-hours:24}") long newAccountHours,
      @Value("${marketplace.fraud.high-quantity-threshold:8}") int highQuantityThreshold) {
    if (reviewThreshold < 1 || reviewThreshold > 100) {
      throw new IllegalArgumentException("Fraud review threshold must be between 1 and 100");
    }
    if (highValueThreshold.signum() <= 0 || newAccountHours < 1 || highQuantityThreshold < 1) {
      throw new IllegalArgumentException("Fraud risk thresholds must be positive");
    }
    this.reviewThreshold = reviewThreshold;
    this.highValueThreshold = highValueThreshold;
    this.newAccountWindow = Duration.ofHours(newAccountHours);
    this.highQuantityThreshold = highQuantityThreshold;
  }

  public FraudAssessment assess(FraudRiskContext context) {
    List<FraudSignal> signals = new ArrayList<>();
    if (context.orderTotal().compareTo(highValueThreshold) >= 0) {
      signals.add(
          new FraudSignal(
              FraudSignalCode.HIGH_ORDER_VALUE,
              55,
              "Order total is at least " + highValueThreshold.toPlainString()));
    }
    if (context.accountAge().compareTo(newAccountWindow) < 0) {
      signals.add(
          new FraudSignal(
              FraudSignalCode.NEW_ACCOUNT,
              25,
              "Buyer account is less than " + newAccountWindow.toHours() + " hours old"));
    }
    if (context.shippingMethod() == com.marketplace.order.entity.ShippingMethod.EXPRESS) {
      signals.add(
          new FraudSignal(FraudSignalCode.EXPRESS_SHIPPING, 20, "Express shipping was selected"));
    }
    if (context.itemQuantity() >= highQuantityThreshold) {
      signals.add(
          new FraudSignal(
              FraudSignalCode.HIGH_ITEM_QUANTITY,
              20,
              "Order contains at least " + highQuantityThreshold + " units"));
    }
    if (context.previousCompletedOrders() == 0) {
      signals.add(
          new FraudSignal(
              FraudSignalCode.FIRST_COMPLETED_ORDER, 10, "Buyer has no previous captured order"));
    }
    int score = Math.min(100, signals.stream().mapToInt(FraudSignal::points).sum());
    return new FraudAssessment(POLICY_VERSION, score, reviewThreshold, signals);
  }
}
