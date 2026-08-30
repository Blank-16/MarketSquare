package com.marketplace.fraud.policy;

public record FraudSignal(FraudSignalCode code, int points, String evidence) {

  public FraudSignal {
    if (points < 1 || points > 100) {
      throw new IllegalArgumentException("Signal points must be between 1 and 100");
    }
    if (evidence == null || evidence.isBlank() || evidence.length() > 255) {
      throw new IllegalArgumentException(
          "Signal evidence must contain between 1 and 255 characters");
    }
  }
}
