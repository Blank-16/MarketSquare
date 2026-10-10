package com.marketplace.payment.entity;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class PaymentDisputeTest {

  private static final Instant NOW = Instant.parse("2026-12-05T10:00:00Z");

  private static PaymentDispute open() {
    return new PaymentDispute(
        UUID.randomUUID(), "dp_1", "needs_response", "fraudulent", 4000L, "usd", NOW, null);
  }

  @Test
  void aNewDisputeIsOpenAndStoresTheCurrencyInUpperCase() {
    PaymentDispute dispute = open();

    assertThat(dispute.getClosedAt()).isNull();
    assertThat(dispute.getCurrency()).isEqualTo("USD");
  }

  @Test
  void aStatusChangeIsAppliedOnceWithoutClosingTheDispute() {
    PaymentDispute dispute = open();

    assertThat(dispute.apply("under_review", false, NOW)).isTrue();
    assertThat(dispute.apply("under_review", false, NOW)).isFalse();

    assertThat(dispute.getStatus()).isEqualTo("under_review");
    assertThat(dispute.getClosedAt()).isNull();
  }

  @Test
  void closingRecordsTheOutcomeAndTheTime() {
    PaymentDispute dispute = open();

    assertThat(dispute.apply("lost", true, NOW)).isTrue();

    assertThat(dispute.getStatus()).isEqualTo("lost");
    assertThat(dispute.getClosedAt()).isEqualTo(NOW);
  }

  @Test
  void aClosedDisputeCannotBeReopenedOrChangedByLateEvents() {
    PaymentDispute dispute = open();
    dispute.apply("won", true, NOW);

    assertThat(dispute.apply("needs_response", false, NOW.plusSeconds(60))).isFalse();
    assertThat(dispute.apply("lost", true, NOW.plusSeconds(60))).isFalse();

    assertThat(dispute.getStatus()).isEqualTo("won");
    assertThat(dispute.getClosedAt()).isEqualTo(NOW);
  }
}
