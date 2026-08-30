package com.marketplace.fraud.policy;

import java.util.List;

public record FraudAssessment(
    String policyVersion, int score, int reviewThreshold, List<FraudSignal> signals) {

  public FraudAssessment {
    signals = List.copyOf(signals);
  }

  public boolean requiresReview() {
    return score >= reviewThreshold;
  }
}
