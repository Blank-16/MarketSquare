package com.marketplace.payment.reconciliation;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class StripeReconciliationJobTest {

  private static final Instant NOW = Instant.parse("2026-12-05T10:07:30Z");
  private static final Instant BUCKET = Instant.parse("2026-12-05T10:00:00Z");

  @Mock private StripeReconciliationService service;
  @Mock private StripeReconciliationStore store;

  private StripeReconciliationJob job;

  @BeforeEach
  void setUp() {
    job = new StripeReconciliationJob(service, store, Clock.fixed(NOW, ZoneOffset.UTC));
  }

  @Test
  void anInstanceThatLostTheHourlyClaimDoesNothing() {
    when(store.tryStartRun(BUCKET, NOW)).thenReturn(false);

    job.run();

    verify(service, never()).run(any());
    verify(store, never()).finishRun(any(), any(), anyString(), any(), any(), any());
  }

  @Test
  void aSuccessfulRunIsRecordedWithItsCounts() {
    when(store.tryStartRun(BUCKET, NOW)).thenReturn(true);
    when(service.run(NOW)).thenReturn(new StripeReconciliationService.Result(120, 3, false));

    job.run();

    verify(store).finishRun(BUCKET, NOW, "OK", 120, 3, null);
  }

  @Test
  void aFailedRunIsRecordedAndDoesNotEscapeTheScheduler() {
    when(store.tryStartRun(BUCKET, NOW)).thenReturn(true);
    when(service.run(NOW)).thenThrow(new IllegalStateException("stripe is down"));

    job.run();

    verify(store)
        .finishRun(
            eq(BUCKET), eq(NOW), eq("FAILED"), isNull(), isNull(), contains("stripe is down"));
  }
}
