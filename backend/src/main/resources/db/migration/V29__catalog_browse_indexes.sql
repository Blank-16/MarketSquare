-- Serve the default storefront listing, category browsing, and price sorting from small partial
-- indexes. Only published rows are ever shown publicly, so drafts and archives stay out of them.
create index idx_products_published_created
    on products (created_at desc)
    where status = 'PUBLISHED';

create index idx_products_published_category_created
    on products (category_id, created_at desc)
    where status = 'PUBLISHED';

create index idx_products_published_price
    on products (price)
    where status = 'PUBLISHED';
