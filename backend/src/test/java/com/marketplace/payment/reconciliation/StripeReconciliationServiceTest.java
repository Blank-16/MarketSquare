package com.marketplace.payment.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class StripeReconciliationServiceTest {

  private static final Instant NOW = Instant.parse("2026-12-05T10:07:00Z");

  @Mock private StripeReconciliationStore store;

  private List<StripeSessionSnapshot> sessions;
  private StripeReconciliationService service;

  @BeforeEach
  void setUp() {
    sessions = new ArrayList<>();
    service = serviceWithCap(500);
  }

  private StripeReconciliationService serviceWithCap(int cap) {
    return new StripeReconciliationService((from, to) -> sessions, store, 48, 15, cap);
  }

  private static StripeSessionSnapshot unpaid(String id) {
    return new StripeSessionSnapshot(
        id, UUID.randomUUID(), NOW.minusSeconds(3600), "unpaid", null, null, false, false);
  }

  private static StripeSessionSnapshot paidForUs(String id) {
    return new StripeSessionSnapshot(
        id, UUID.randomUUID(), NOW.minusSeconds(3600), "paid", "pi_" + id, null, false, false);
  }

  @Test
  void sessionsAreComparedWithLocalPaymentsInBatchesOfOneHundred() {
    for (int i = 0; i < 250; i++) {
      sessions.add(unpaid("cs_" + i));
    }
    when(store.findLocalPayments(anyList())).thenReturn(Map.of());
    when(store.settledPaymentsBetween(any(), any())).thenReturn(List.of());

    StripeReconciliationService.Result result = service.run(NOW);

    ArgumentCaptor<Collection<String>> ids = ArgumentCaptor.forClass(Collection.class);
    verify(store, times(3)).findLocalPayments(ids.capture());
    assertThat(ids.getAllValues()).extracting(Collection::size).containsExactly(100, 100, 50);
    assertThat(result.sessionsChecked()).isEqualTo(250);
    assertThat(result.findings()).isZero();
    assertThat(result.capped()).isFalse();
  }

  @Test
  void findingsAreRecordedAndUnseenOnesInTheWindowAreResolved() {
    sessions.add(paidForUs("cs_a"));
    when(store.findLocalPayments(anyList())).thenReturn(Map.of());
    when(store.settledPaymentsBetween(any(), any())).thenReturn(List.of());

    StripeReconciliationService.Result result = service.run(NOW);

    ArgumentCaptor<List<ReconciliationFinding>> recorded = ArgumentCaptor.forClass(List.class);
    verify(store).upsertFindings(recorded.capture(), eq(NOW));
    assertThat(recorded.getValue())
        .extracting(ReconciliationFinding::type)
        .containsExactly(FindingType.STRIPE_PAID_UNKNOWN_LOCALLY);
    verify(store).resolveUnseen(NOW, NOW.minusSeconds(48 * 3600), NOW.minusSeconds(15 * 60));
    assertThat(result.findings()).isEqualTo(1);
  }

  @Test
  void aSettledLocalPaymentMissingFromStripeIsReportedButSeenOnesAreNot() {
    sessions.add(
        new StripeSessionSnapshot(
            "cs_seen",
            UUID.randomUUID(),
            NOW.minusSeconds(7200),
            "unpaid",
            null,
            null,
            false,
            false));
    when(store.findLocalPayments(anyList())).thenReturn(Map.of());
    when(store.settledPaymentsBetween(any(), any()))
        .thenReturn(
            List.of(
                new StripeReconciliationStore.SettledPayment(
                    "cs_seen", UUID.randomUUID(), NOW.minusSeconds(7200)),
                new StripeReconciliationStore.SettledPayment(
                    "cs_lost", UUID.randomUUID(), NOW.minusSeconds(7200))));

    service.run(NOW);

    ArgumentCaptor<List<ReconciliationFinding>> recorded = ArgumentCaptor.forClass(List.class);
    verify(store).upsertFindings(recorded.capture(), any());
    assertThat(recorded.getValue())
        .extracting(ReconciliationFinding::sessionId)
        .containsExactly("cs_lost");
  }

  @Test
  void theLocalToStripeCheckSkipsTheFirstHourOfTheWindow() {
    when(store.settledPaymentsBetween(any(), any())).thenReturn(List.of());

    service.run(NOW);

    verify(store).settledPaymentsBetween(NOW.minusSeconds(47 * 3600), NOW.minusSeconds(15 * 60));
  }

  @Test
  void aRunOverTheFindingCapRecordsTheCapAndDoesNotResolveAnything() {
    sessions.add(paidForUs("cs_a"));
    sessions.add(paidForUs("cs_b"));
    sessions.add(paidForUs("cs_c"));
    when(store.findLocalPayments(anyList())).thenReturn(Map.of());
    when(store.settledPaymentsBetween(any(), any())).thenReturn(List.of());

    StripeReconciliationService.Result result = serviceWithCap(2).run(NOW);

    ArgumentCaptor<List<ReconciliationFinding>> recorded = ArgumentCaptor.forClass(List.class);
    verify(store).upsertFindings(recorded.capture(), any());
    assertThat(recorded.getValue()).hasSize(2);
    verify(store, never()).resolveUnseen(any(), any(), any());
    assertThat(result.capped()).isTrue();
    assertThat(result.findings()).isEqualTo(2);
  }

  @Test
  void aFailureListingStripeWritesNothing() {
    StripeReconciliationService failing =
        new StripeReconciliationService(
            (from, to) -> {
              throw new IllegalStateException("stripe is down");
            },
            store,
            48,
            15,
            500);

    assertThatThrownBy(() -> failing.run(NOW)).hasMessage("stripe is down");

    verify(store, never()).upsertFindings(any(), any());
    verify(store, never()).resolveUnseen(any(), any(), any());
  }
}
