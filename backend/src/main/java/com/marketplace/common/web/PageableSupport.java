package com.marketplace.common.web;

import java.util.Set;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

/**
 * Enforces one shared upper bound on page size across every paginated endpoint, so no single
 * service can forget it.
 */
public final class PageableSupport {

  public static final int MAX_PAGE_SIZE = 100;

  private PageableSupport() {}

  public static Pageable capped(Pageable pageable) {
    return PageRequest.of(
        pageable.getPageNumber(),
        Math.min(pageable.getPageSize(), MAX_PAGE_SIZE),
        pageable.getSort());
  }

  /**
   * Drops client-provided sort properties that are not part of the endpoint contract. This avoids
   * turning invalid property paths into persistence errors and keeps repository ordering explicit.
   */
  public static Pageable restrictedSort(
      Pageable pageable, Set<String> allowedProperties, Sort defaultSort) {
    Sort requested =
        Sort.by(
            pageable.getSort().stream()
                .filter(order -> allowedProperties.contains(order.getProperty()))
                .toList());
    return PageRequest.of(
        pageable.getPageNumber(),
        Math.min(pageable.getPageSize(), MAX_PAGE_SIZE),
        requested.isSorted() ? requested : defaultSort);
  }
}
