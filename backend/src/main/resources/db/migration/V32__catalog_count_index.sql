-- Every uncached catalog page also runs a count over published products owned by approved sellers.
-- Both predicates were checked row by row against the heap, so the count cost grew with the table.
-- This covering index lets the planner answer the count, with or without a category filter, from
-- the index alone: the seller_id needed for the approved-seller check is in the index.
create index if not exists idx_products_published_category_seller
    on products (category_id, seller_id)
    where status = 'PUBLISHED';
