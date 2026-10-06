package com.marketplace.catalog.service;

/**
 * Prepares user input for a {@code LIKE} pattern. Without this, a typed {@code %} or {@code _} acts
 * as a wildcard, so a search for "100%" matches everything.
 *
 * <p>The escape character is {@code !}, not a backslash, because backslashes inside JPQL string
 * literals are interpreted differently across Hibernate versions.
 */
public final class SearchKeywords {

  /** Must match the {@code escape} clause in {@code ProductRepository.search}. */
  public static final char ESCAPE = '!';

  private SearchKeywords() {}

  /** Returns null for null or blank input so callers can skip the keyword predicate. */
  public static String normalize(String keyword) {
    return keyword == null || keyword.isBlank() ? null : keyword.trim();
  }

  public static String escapeLike(String value) {
    StringBuilder escaped = new StringBuilder(value.length() + 4);
    for (int i = 0; i < value.length(); i++) {
      char current = value.charAt(i);
      if (current == ESCAPE || current == '%' || current == '_') {
        escaped.append(ESCAPE);
      }
      escaped.append(current);
    }
    return escaped.toString();
  }
}
