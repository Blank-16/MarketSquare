-- Several hot lookups had no index on the column they filter by, so each one scanned its whole table
-- and slowed as data grew. Foreign keys in PostgreSQL are not indexed automatically on the referencing
-- side. Measured effect is recorded in docs/architecture/next-phase-engineering-plan.md.
--
-- Operations note: building these indexes blocks writes to the table for the duration of the build. For
-- large tables, create them first with CREATE INDEX CONCURRENTLY outside a transaction; the IF NOT
-- EXISTS guards then make this migration a no-op.

-- Images are loaded for every catalog page and product detail that misses the cache.
create index if not exists idx_product_images_product_order
    on product_images (product_id, display_order);

-- Order detail and order lists load items by order; seller order lists filter by seller; delivered-item
-- checks (review eligibility) filter by product.
create index if not exists idx_order_items_order on order_items (order_id);
create index if not exists idx_order_items_seller_order on order_items (seller_id, order_id);
create index if not exists idx_order_items_product on order_items (product_id);

-- Product review lists and counts, seller rating averages, and the duplicate-review check by item.
create index if not exists idx_reviews_product_created on reviews (product_id, created_at desc);
create index if not exists idx_reviews_order_item on reviews (order_item_id);

-- Resolved on every seller-scoped request.
create index if not exists idx_sellers_user on sellers (user_id);

-- The periodic sweep for orders that never reached Stripe only ever reads this small slice.
create index if not exists idx_orders_unattached_pending
    on orders (created_at)
    where status = 'PENDING' and stripe_payment_intent_id is null;

-- Admin order lists and the reconciliation view page by newest first. Without this index every page
-- sorts the whole orders table.
create index if not exists idx_orders_created_id on orders (created_at desc, id desc);
