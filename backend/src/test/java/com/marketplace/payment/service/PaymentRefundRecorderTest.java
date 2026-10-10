package com.marketplace.payment.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.marketplace.payment.entity.Payment;
import com.marketplace.payment.entity.PaymentStatus;
import com.marketplace.payment.repository.PaymentRepository;
import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class PaymentRefundRecorderTest {

  @Mock private PaymentRepository paymentRepository;

  private PaymentRefundRecorder recorder;
  private Payment payment;

  @BeforeEach
  void setUp() {
    recorder = new PaymentRefundRecorder(paymentRepository);
    payment = new Payment(UUID.randomUUID(), "cs_1", new BigDecimal("40.00"));
    payment.markCaptured("pi_1", 4000L, "usd");
  }

  @Test
  void aFullRefundMadeOutsideThePlatformUpdatesAndSavesThePayment() {
    when(paymentRepository.findByPaymentIntentId("pi_1")).thenReturn(Optional.of(payment));

    assertThat(recorder.record("pi_1", 4000L, true)).isEqualTo(RecordOutcome.APPLIED);

    assertThat(payment.getStatus()).isEqualTo(PaymentStatus.REFUNDED);
    verify(paymentRepository).save(payment);
  }

  @Test
  void aPartialRefundIsSavedWithoutChangingTheStatus() {
    when(paymentRepository.findByPaymentIntentId("pi_1")).thenReturn(Optional.of(payment));

    assertThat(recorder.record("pi_1", 1000L, false)).isEqualTo(RecordOutcome.APPLIED);

    assertThat(payment.getStatus()).isEqualTo(PaymentStatus.CAPTURED);
    assertThat(payment.getRefundedMinor()).isEqualTo(1000L);
    verify(paymentRepository).save(payment);
  }

  @Test
  void aRedeliveredEventIsANoOpAndWritesNothing() {
    payment.recordRefund(4000L, true);
    when(paymentRepository.findByPaymentIntentId("pi_1")).thenReturn(Optional.of(payment));

    assertThat(recorder.record("pi_1", 4000L, true)).isEqualTo(RecordOutcome.NO_CHANGE);

    verify(paymentRepository, never()).save(any());
  }

  @Test
  void anUnknownPaymentIntentIsUnresolvedSoTheEventCanBeDeliveredAgain() {
    when(paymentRepository.findByPaymentIntentId("pi_unknown")).thenReturn(Optional.empty());

    assertThat(recorder.record("pi_unknown", 4000L, true)).isEqualTo(RecordOutcome.UNRESOLVED);

    verify(paymentRepository, never()).save(any());
  }
}
