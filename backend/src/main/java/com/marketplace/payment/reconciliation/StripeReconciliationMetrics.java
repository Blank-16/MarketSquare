package com.marketplace.payment.reconciliation;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * Gauges read from the database on scrape, so every instance reports the same values no matter
 * which one ran the job.
 */
@Component
@ConditionalOnProperty(name = "marketplace.stripe.reconciliation.enabled", havingValue = "true")
public class StripeReconciliationMetrics {

  /** A finding must survive this long before it counts, so in-flight webhooks do not alert. */
  static final Duration CONFIRM_AFTER = Duration.ofMinutes(30);

  public StripeReconciliationMetrics(
      MeterRegistry registry, StripeReconciliationStore store, Clock clock) {
    Gauge.builder(
            "marketplace.stripe.reconciliation.confirmed.findings",
            () -> store.countConfirmedOpen(Instant.now(clock).minus(CONFIRM_AFTER)))
        .description("Open differences between Stripe and local payments seen for over 30 minutes")
        .register(registry);
    Gauge.builder(
            "marketplace.stripe.reconciliation.seconds.since.success",
            () -> {
              Instant last = store.lastSuccessfulRun();
              return last == null ? -1 : Duration.between(last, Instant.now(clock)).toSeconds();
            })
        .description("Seconds since the last successful run; -1 when none has finished")
        .register(registry);
  }
}
