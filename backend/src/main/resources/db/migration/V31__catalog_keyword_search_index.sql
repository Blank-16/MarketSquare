-- Keyword search used `lower(col) like '%term%'` over four columns of two tables. A leading wildcard
-- cannot use a btree index and an OR spanning two tables cannot use any single-table index, so every
-- cache-miss search scanned the whole products table. This migration keeps the exact matching
-- semantics (case-insensitive substring over title, brand, description and category name) but
-- serves them from one trigram GIN index.
--
-- Operations note: on a large products table the backfill below rewrites every row and the index build
-- blocks writes. Run it in a low-traffic window, or pre-create the column and index by hand with
-- CREATE INDEX CONCURRENTLY and let this migration find them already present.
create extension if not exists pg_trgm;

alter table products add column if not exists search_text text not null default '';

-- Description is capped so the index and trigger cost stay bounded for very long listings.
create or replace function products_compute_search_text(
    p_title text, p_brand text, p_description text, p_category_id uuid) returns text
    language sql stable as
$$
select lower(
    coalesce(p_title, '') || ' ' || coalesce(p_brand, '') || ' ' ||
    coalesce((select c.name from categories c where c.id = p_category_id), '') || ' ' ||
    left(coalesce(p_description, ''), 1000))
$$;

create or replace function products_set_search_text() returns trigger
    language plpgsql as
$$
begin
    new.search_text := products_compute_search_text(new.title, new.brand, new.description, new.category_id);
    return new;
end
$$;

create trigger trg_products_search_text
    before insert or update of title, brand, description, category_id
    on products
    for each row
execute function products_set_search_text();

-- Category renames must refresh the denormalised text of their products.
create or replace function categories_refresh_product_search_text() returns trigger
    language plpgsql as
$$
begin
    update products
    set search_text = products_compute_search_text(title, brand, description, category_id)
    where category_id = new.id;
    return null;
end
$$;

create trigger trg_categories_search_text
    after update of name
    on categories
    for each row
    when (old.name is distinct from new.name)
execute function categories_refresh_product_search_text();

update products
set search_text = products_compute_search_text(title, brand, description, category_id);

-- Only published rows are ever searched publicly, so drafts and archives stay out of the index.
create index idx_products_search_text_trgm
    on products using gin (search_text gin_trgm_ops)
    where status = 'PUBLISHED';
