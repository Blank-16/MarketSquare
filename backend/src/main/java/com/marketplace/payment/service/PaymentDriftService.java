package com.marketplace.payment.service;

import com.marketplace.payment.dto.PaymentDriftItem;
import com.marketplace.payment.dto.PaymentDriftReport;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Reads the reconciliation view added in V33. Read only; it never changes an order or payment. */
@Service
public class PaymentDriftService {

  public static final int MAX_ITEMS = 200;

  private static final String COUNTS_SQL =
      "select drift_type, count(*) as total from v_payment_order_drift group by drift_type"
          + " order by drift_type";

  private static final String ITEMS_SQL =
      "select order_id, payment_id, drift_type, order_status, payment_status, since"
          + " from v_payment_order_drift order by since, order_id limit :limit";

  private final NamedParameterJdbcTemplate jdbc;

  public PaymentDriftService(NamedParameterJdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  @Transactional(readOnly = true)
  public PaymentDriftReport report() {
    Map<String, Long> counts = new LinkedHashMap<>();
    jdbc.query(
        COUNTS_SQL,
        Map.of(),
        (rs, rowNumber) -> {
          counts.put(rs.getString("drift_type"), rs.getLong("total"));
          return rowNumber;
        });
    List<PaymentDriftItem> items =
        jdbc.query(
            ITEMS_SQL,
            Map.of("limit", MAX_ITEMS),
            (rs, rowNumber) ->
                new PaymentDriftItem(
                    rs.getObject("order_id", UUID.class),
                    rs.getObject("payment_id", UUID.class),
                    rs.getString("drift_type"),
                    rs.getString("order_status"),
                    rs.getString("payment_status"),
                    rs.getTimestamp("since").toInstant()));
    long total = counts.values().stream().mapToLong(Long::longValue).sum();
    return new PaymentDriftReport(total, counts, items);
  }
}
