package com.marketplace.payment.reconciliation;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Runs the Stripe comparison once per hour across all instances: each instance tries to claim the
 * current hour and only the one that inserts the row proceeds. Off by default so environments with
 * placeholder Stripe keys do not fail every hour.
 */
@Component
@ConditionalOnProperty(name = "marketplace.stripe.reconciliation.enabled", havingValue = "true")
public class StripeReconciliationJob {

  private static final Logger log = LoggerFactory.getLogger(StripeReconciliationJob.class);

  private final StripeReconciliationService service;
  private final StripeReconciliationStore store;
  private final Clock clock;

  public StripeReconciliationJob(
      StripeReconciliationService service, StripeReconciliationStore store, Clock clock) {
    this.service = service;
    this.store = store;
    this.clock = clock;
  }

  @Scheduled(cron = "${marketplace.stripe.reconciliation.cron:0 7 * * * *}")
  public void run() {
    Instant now = Instant.now(clock);
    Instant bucket = now.truncatedTo(ChronoUnit.HOURS);
    if (!store.tryStartRun(bucket, now)) {
      log.debug("stripe reconciliation for {} is running on another instance", bucket);
      return;
    }
    try {
      StripeReconciliationService.Result result = service.run(now);
      store.finishRun(
          bucket,
          Instant.now(clock),
          "OK",
          result.sessionsChecked(),
          result.findings(),
          result.capped() ? "finding cap reached" : null);
      log.info(
          "stripe reconciliation checked {} sessions and recorded {} differences",
          result.sessionsChecked(),
          result.findings());
    } catch (RuntimeException ex) {
      log.error("stripe reconciliation failed", ex);
      store.finishRun(bucket, Instant.now(clock), "FAILED", null, null, ex.toString());
    }
  }
}
