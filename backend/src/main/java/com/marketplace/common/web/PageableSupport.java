package com.marketplace.common.web;

import org.springframework.data.domain.Pageable;

/** Enforces one shared upper bound on page size across every paginated endpoint, so no single service can forget it. */
public final class PageableSupport {

    public static final int MAX_PAGE_SIZE = 100;

    private PageableSupport() {}

    public static Pageable capped(Pageable pageable) {
        return pageable.getPageSize() > MAX_PAGE_SIZE
                ? Pageable.ofSize(MAX_PAGE_SIZE).withPage(pageable.getPageNumber())
                : pageable;
    }
}
