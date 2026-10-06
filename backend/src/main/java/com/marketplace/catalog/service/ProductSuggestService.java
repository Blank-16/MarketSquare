package com.marketplace.catalog.service;

import com.marketplace.catalog.dto.ProductSuggestion;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Search-as-you-type suggestions. One narrow, index-backed query returns a handful of small rows,
 * so a keystroke never pays for entity loading, variant fetches or a count query.
 */
@Service
public class ProductSuggestService {

  /** Trigram indexes need at least three characters; shorter input would scan the table. */
  public static final int MIN_QUERY_LENGTH = 3;

  public static final int MAX_QUERY_LENGTH = 80;
  public static final int MAX_RESULTS = 6;

  private static final String SUGGEST_SQL =
      """
      select p.id, p.title, p.price,
             (select i.url from product_images i
               where i.product_id = p.id order by i.display_order limit 1) as image_url
        from products p
       where p.status = 'PUBLISHED'
         and exists (select 1 from sellers s where s.id = p.seller_id and s.status = 'APPROVED')
         and p.search_text like :pattern escape '!'
       order by p.created_at desc
       limit :limit
      """;

  private final NamedParameterJdbcTemplate jdbc;

  public ProductSuggestService(NamedParameterJdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  @Transactional(readOnly = true)
  public List<ProductSuggestion> suggest(String rawQuery) {
    String query = rawQuery == null ? "" : rawQuery.trim();
    if (query.length() < MIN_QUERY_LENGTH || query.length() > MAX_QUERY_LENGTH) {
      return List.of();
    }
    Map<String, Object> parameters =
        Map.of(
            "pattern",
            "%" + SearchKeywords.escapeLike(query.toLowerCase(Locale.ROOT)) + "%",
            "limit",
            MAX_RESULTS);
    return jdbc.query(
        SUGGEST_SQL,
        parameters,
        (rs, rowNumber) ->
            new ProductSuggestion(
                rs.getObject("id", UUID.class),
                rs.getString("title"),
                rs.getBigDecimal("price"),
                rs.getString("image_url")));
  }
}
