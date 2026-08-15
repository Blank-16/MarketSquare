-- REFRESH MATERIALIZED VIEW CONCURRENTLY requires at least one unique index on the view,
-- otherwise every refresh takes a lock that blocks reads for its duration.
create unique index idx_popular_products_unique on popular_products (category_id, product_id);
