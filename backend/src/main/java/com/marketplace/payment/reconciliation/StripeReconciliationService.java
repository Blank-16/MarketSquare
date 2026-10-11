package com.marketplace.payment.reconciliation;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

/**
 * Compares recent Stripe checkout sessions with local payments and records the differences. Stripe
 * I/O happens outside any database transaction; every database write is its own short statement.
 */
@Service
@ConditionalOnProperty(name = "marketplace.stripe.reconciliation.enabled", havingValue = "true")
public class StripeReconciliationService {

  private static final Logger log = LoggerFactory.getLogger(StripeReconciliationService.class);
  private static final int BATCH_SIZE = 100;

  /** Payment rows are created moments after their Stripe session, so edges need slack. */
  private static final Duration EDGE_MARGIN = Duration.ofHours(1);

  private final StripeSessionSource source;
  private final StripeReconciliationStore store;
  private final Duration lookback;
  private final Duration settle;
  private final int maxFindingsPerRun;

  public StripeReconciliationService(
      StripeSessionSource source,
      StripeReconciliationStore store,
      @Value("${marketplace.stripe.reconciliation.lookback-hours:48}") long lookbackHours,
      @Value("${marketplace.stripe.reconciliation.settle-minutes:15}") long settleMinutes,
      @Value("${marketplace.stripe.reconciliation.max-findings-per-run:500}")
          int maxFindingsPerRun) {
    this.source = source;
    this.store = store;
    this.lookback = Duration.ofHours(lookbackHours);
    this.settle = Duration.ofMinutes(settleMinutes);
    this.maxFindingsPerRun = maxFindingsPerRun;
  }

  public record Result(int sessionsChecked, int findings, boolean capped) {}

  public Result run(Instant now) {
    Instant windowStart = now.minus(lookback);
    Instant windowEnd = now.minus(settle);

    Set<String> seen = new HashSet<>();
    List<ReconciliationFinding> findings = new ArrayList<>();
    List<StripeSessionSnapshot> batch = new ArrayList<>(BATCH_SIZE);
    for (StripeSessionSnapshot session : source.sessionsCreatedBetween(windowStart, windowEnd)) {
      seen.add(session.sessionId());
      batch.add(session);
      if (batch.size() == BATCH_SIZE) {
        compare(batch, findings);
        batch.clear();
      }
    }
    compare(batch, findings);

    for (StripeReconciliationStore.SettledPayment payment :
        store.settledPaymentsBetween(windowStart.plus(EDGE_MARGIN), windowEnd)) {
      if (!seen.contains(payment.sessionId())) {
        findings.add(
            StripeReconciliationPolicy.missingAtStripe(
                payment.sessionId(), payment.orderId(), payment.createdAt()));
      }
    }

    boolean capped = findings.size() > maxFindingsPerRun;
    if (capped) {
      log.error(
          "stripe reconciliation found {} differences, more than the cap of {}; recording the first"
              + " {}. A mismatch between test and live Stripe keys looks like this.",
          findings.size(),
          maxFindingsPerRun,
          maxFindingsPerRun);
    }
    List<ReconciliationFinding> recorded =
        capped ? findings.subList(0, maxFindingsPerRun) : findings;
    store.upsertFindings(recorded, now);
    // A capped run did not record everything it saw, so absence proves nothing.
    if (!capped) {
      int resolved = store.resolveUnseen(now, windowStart, windowEnd);
      if (resolved > 0) {
        log.info("stripe reconciliation resolved {} earlier findings", resolved);
      }
    }
    return new Result(seen.size(), recorded.size(), capped);
  }

  private void compare(List<StripeSessionSnapshot> batch, List<ReconciliationFinding> findings) {
    if (batch.isEmpty()) {
      return;
    }
    Map<String, LocalPayment> locals =
        store.findLocalPayments(batch.stream().map(StripeSessionSnapshot::sessionId).toList());
    for (StripeSessionSnapshot session : batch) {
      findings.addAll(
          StripeReconciliationPolicy.evaluate(session, locals.get(session.sessionId())));
    }
  }
}
