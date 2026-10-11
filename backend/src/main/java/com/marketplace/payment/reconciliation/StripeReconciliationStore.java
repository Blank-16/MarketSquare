package com.marketplace.payment.reconciliation;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.stereotype.Repository;

/**
 * Database access for the Stripe comparison. The statements live in {@code
 * resources/sql/stripe-reconciliation} so {@code performance/db/verify_stripe_reconciliation.py}
 * can run the same text against PostgreSQL.
 */
@Repository
public class StripeReconciliationStore {

  private static final int ID_CHUNK = 500;

  private final NamedParameterJdbcTemplate jdbc;
  private final String startRun = sql("start-run");
  private final String finishRun = sql("finish-run");
  private final String upsertFinding = sql("upsert-finding");
  private final String resolveStale = sql("resolve-stale");
  private final String localPayments = sql("local-payments");
  private final String settledBetween = sql("settled-payments-between");
  private final String confirmedOpenCount = sql("confirmed-open-count");
  private final String lastSuccess = sql("last-success");

  public StripeReconciliationStore(NamedParameterJdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  /** True for exactly one caller per bucket. */
  public boolean tryStartRun(Instant bucket, Instant startedAt) {
    return jdbc.update(
            startRun,
            new MapSqlParameterSource()
                .addValue("bucket", Timestamp.from(bucket))
                .addValue("startedAt", Timestamp.from(startedAt)))
        == 1;
  }

  public void finishRun(
      Instant bucket,
      Instant finishedAt,
      String status,
      Integer sessionsChecked,
      Integer findings,
      String error) {
    jdbc.update(
        finishRun,
        new MapSqlParameterSource()
            .addValue("bucket", Timestamp.from(bucket))
            .addValue("finishedAt", Timestamp.from(finishedAt))
            .addValue("status", status)
            .addValue("sessionsChecked", sessionsChecked)
            .addValue("findings", findings)
            .addValue(
                "error", error == null ? null : error.substring(0, Math.min(error.length(), 500))));
  }

  public Map<String, LocalPayment> findLocalPayments(Collection<String> sessionIds) {
    Map<String, LocalPayment> bySession = new HashMap<>();
    List<String> ids = new ArrayList<>(sessionIds);
    for (int from = 0; from < ids.size(); from += ID_CHUNK) {
      List<String> chunk = ids.subList(from, Math.min(from + ID_CHUNK, ids.size()));
      jdbc.query(
          localPayments,
          new MapSqlParameterSource("sessionIds", chunk),
          (rs, rowNumber) -> {
            Long refunded = rs.getObject("refunded_minor", Long.class);
            LocalPayment payment =
                new LocalPayment(
                    rs.getString("stripe_session_id"),
                    rs.getObject("payment_id", UUID.class),
                    rs.getObject("order_id", UUID.class),
                    rs.getString("status"),
                    rs.getString("payment_intent_id"),
                    refunded,
                    rs.getBoolean("has_dispute"));
            bySession.put(payment.sessionId(), payment);
            return rowNumber;
          });
    }
    return bySession;
  }

  /** Session id, order id and creation time of captured or refunded payments in the window. */
  public List<SettledPayment> settledPaymentsBetween(Instant from, Instant to) {
    return jdbc.query(
        settledBetween,
        new MapSqlParameterSource()
            .addValue("from", Timestamp.from(from))
            .addValue("to", Timestamp.from(to)),
        (rs, rowNumber) ->
            new SettledPayment(
                rs.getString("stripe_session_id"),
                rs.getObject("order_id", UUID.class),
                rs.getTimestamp("created_at").toInstant()));
  }

  public void upsertFindings(List<ReconciliationFinding> findings, Instant seenAt) {
    if (findings.isEmpty()) {
      return;
    }
    SqlParameterSource[] batch =
        findings.stream()
            .map(
                finding ->
                    new MapSqlParameterSource()
                        .addValue("sessionId", finding.sessionId())
                        .addValue("type", finding.type().name())
                        .addValue(
                            "orderId",
                            finding.orderId() == null ? null : finding.orderId().toString())
                        .addValue("detail", finding.detail())
                        .addValue("sessionCreatedAt", Timestamp.from(finding.sessionCreatedAt()))
                        .addValue("seenAt", Timestamp.from(seenAt)))
            .toArray(SqlParameterSource[]::new);
    jdbc.batchUpdate(upsertFinding, batch);
  }

  /** Resolves findings in the window that this run, started at {@code runStart}, did not see. */
  public int resolveUnseen(Instant runStart, Instant windowStart, Instant windowEnd) {
    return jdbc.update(
        resolveStale,
        new MapSqlParameterSource()
            .addValue("now", Timestamp.from(runStart))
            .addValue("runStart", Timestamp.from(runStart))
            .addValue("windowStart", Timestamp.from(windowStart))
            .addValue("windowEnd", Timestamp.from(windowEnd)));
  }

  public long countConfirmedOpen(Instant confirmedBefore) {
    Long count =
        jdbc.queryForObject(
            confirmedOpenCount,
            new MapSqlParameterSource("confirmedBefore", Timestamp.from(confirmedBefore)),
            Long.class);
    return count == null ? 0L : count;
  }

  /** Null when no run has finished successfully. */
  public Instant lastSuccessfulRun() {
    Timestamp finished =
        jdbc.queryForObject(lastSuccess, new MapSqlParameterSource(), Timestamp.class);
    return finished == null ? null : finished.toInstant();
  }

  public record SettledPayment(String sessionId, UUID orderId, Instant createdAt) {}

  private static String sql(String name) {
    try (var in =
        new ClassPathResource("sql/stripe-reconciliation/" + name + ".sql").getInputStream()) {
      return new String(in.readAllBytes(), StandardCharsets.UTF_8);
    } catch (IOException ex) {
      throw new UncheckedIOException(ex);
    }
  }
}
