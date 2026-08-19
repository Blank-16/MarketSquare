drop index if exists idx_popular_products_product;
create unique index uk_popular_products_product on popular_products(product_id);
