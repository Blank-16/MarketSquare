package com.marketplace.payment.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.marketplace.payment.entity.Payment;
import com.marketplace.payment.entity.PaymentDispute;
import com.marketplace.payment.repository.PaymentDisputeRepository;
import com.marketplace.payment.repository.PaymentRepository;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class PaymentDisputeRecorderTest {

  private static final Instant NOW = Instant.parse("2026-12-05T10:00:00Z");
  private static final Instant DUE = Instant.parse("2026-12-15T23:59:59Z");

  @Mock private PaymentRepository paymentRepository;
  @Mock private PaymentDisputeRepository disputeRepository;

  private PaymentDisputeRecorder recorder;
  private Payment payment;

  @BeforeEach
  void setUp() {
    recorder =
        new PaymentDisputeRecorder(
            paymentRepository, disputeRepository, Clock.fixed(NOW, ZoneOffset.UTC));
    payment = new Payment(UUID.randomUUID(), "cs_1", new BigDecimal("40.00"));
    payment.markCaptured("pi_1", 4000L, "usd");
  }

  private static DisputeSnapshot snapshot(String status, boolean closed) {
    return new DisputeSnapshot("dp_1", "pi_1", status, "fraudulent", 4000L, "usd", DUE, closed);
  }

  @Test
  void aNewDisputeIsStoredOpenWithItsEvidenceDeadline() {
    when(paymentRepository.findByPaymentIntentId("pi_1")).thenReturn(Optional.of(payment));
    when(disputeRepository.findByStripeDisputeId("dp_1")).thenReturn(Optional.empty());

    assertThat(recorder.record(snapshot("needs_response", false))).isEqualTo(RecordOutcome.APPLIED);

    ArgumentCaptor<PaymentDispute> saved = ArgumentCaptor.forClass(PaymentDispute.class);
    verify(disputeRepository).save(saved.capture());
    assertThat(saved.getValue().getClosedAt()).isNull();
    assertThat(saved.getValue().getEvidenceDueBy()).isEqualTo(DUE);
    assertThat(saved.getValue().getAmountMinor()).isEqualTo(4000L);
    assertThat(saved.getValue().getPaymentId()).isEqualTo(payment.getId());
  }

  @Test
  void aRedeliveredCreationEventIsANoOp() {
    PaymentDispute existing =
        new PaymentDispute(
            payment.getId(), "dp_1", "needs_response", "fraudulent", 4000L, "usd", DUE, null);
    when(paymentRepository.findByPaymentIntentId("pi_1")).thenReturn(Optional.of(payment));
    when(disputeRepository.findByStripeDisputeId("dp_1")).thenReturn(Optional.of(existing));

    assertThat(recorder.record(snapshot("needs_response", false)))
        .isEqualTo(RecordOutcome.NO_CHANGE);

    verify(disputeRepository, never()).save(any());
  }

  @Test
  void theClosedEventClosesAnOpenDispute() {
    PaymentDispute existing =
        new PaymentDispute(
            payment.getId(), "dp_1", "needs_response", "fraudulent", 4000L, "usd", DUE, null);
    when(paymentRepository.findByPaymentIntentId("pi_1")).thenReturn(Optional.of(payment));
    when(disputeRepository.findByStripeDisputeId("dp_1")).thenReturn(Optional.of(existing));

    assertThat(recorder.record(snapshot("lost", true))).isEqualTo(RecordOutcome.APPLIED);

    assertThat(existing.getStatus()).isEqualTo("lost");
    assertThat(existing.getClosedAt()).isEqualTo(NOW);
    verify(disputeRepository).save(existing);
  }

  @Test
  void aClosedEventThatArrivesFirstStoresTheDisputeAlreadyClosed() {
    when(paymentRepository.findByPaymentIntentId("pi_1")).thenReturn(Optional.of(payment));
    when(disputeRepository.findByStripeDisputeId("dp_1")).thenReturn(Optional.empty());

    recorder.record(snapshot("won", true));

    ArgumentCaptor<PaymentDispute> saved = ArgumentCaptor.forClass(PaymentDispute.class);
    verify(disputeRepository).save(saved.capture());
    assertThat(saved.getValue().getClosedAt()).isEqualTo(NOW);
    assertThat(saved.getValue().getStatus()).isEqualTo("won");
  }

  @Test
  void aLateCreationEventCannotReopenAClosedDispute() {
    PaymentDispute closed =
        new PaymentDispute(payment.getId(), "dp_1", "won", "fraudulent", 4000L, "usd", DUE, NOW);
    when(paymentRepository.findByPaymentIntentId("pi_1")).thenReturn(Optional.of(payment));
    when(disputeRepository.findByStripeDisputeId("dp_1")).thenReturn(Optional.of(closed));

    assertThat(recorder.record(snapshot("needs_response", false)))
        .isEqualTo(RecordOutcome.NO_CHANGE);

    assertThat(closed.getClosedAt()).isEqualTo(NOW);
    verify(disputeRepository, never()).save(any());
  }

  @Test
  void aDisputeForAnUnknownPaymentIntentIsUnresolved() {
    when(paymentRepository.findByPaymentIntentId("pi_1")).thenReturn(Optional.empty());

    assertThat(recorder.record(snapshot("needs_response", false)))
        .isEqualTo(RecordOutcome.UNRESOLVED);

    verify(disputeRepository, never()).save(any());
  }
}
