package com.marketplace.fraud;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.marketplace.fraud.entity.FraudReview;
import com.marketplace.fraud.entity.FraudReviewStatus;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class FraudReviewTest {

  @Test
  void approvalCapturesTheActorReasonAndDecisionTime() {
    FraudReview review = new FraudReview(UUID.randomUUID(), "rules-v1", 65);
    UUID actor = UUID.randomUUID();
    Instant decidedAt = Instant.parse("2026-08-24T12:00:00Z");

    review.approve(actor, "  Confirmed buyer identity  ", decidedAt);

    assertThat(review.getStatus()).isEqualTo(FraudReviewStatus.APPROVED);
    assertThat(review.getReviewedBy()).isEqualTo(actor);
    assertThat(review.getDecisionReason()).isEqualTo("Confirmed buyer identity");
    assertThat(review.getReviewedAt()).isEqualTo(decidedAt);
  }

  @Test
  void aTerminalReviewCannotBeDecidedAgain() {
    FraudReview review = new FraudReview(UUID.randomUUID(), "rules-v1", 65);
    review.reject(UUID.randomUUID(), "Confirmed abuse", Instant.now());

    assertThatThrownBy(() -> review.approve(UUID.randomUUID(), "Changed mind", Instant.now()))
        .isInstanceOf(IllegalStateException.class);
  }

  @Test
  void cancellationClosesTheQueueWithoutInventingAReviewer() {
    FraudReview review = new FraudReview(UUID.randomUUID(), "rules-v1", 65);

    review.cancel("Buyer cancelled the order", Instant.now());

    assertThat(review.getStatus()).isEqualTo(FraudReviewStatus.CANCELLED);
    assertThat(review.getReviewedBy()).isNull();
  }
}
