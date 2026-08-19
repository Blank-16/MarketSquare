alter table products add column brand varchar(120) not null default 'Marketplace Select';

create table product_variants (
    id uuid primary key default uuid_generate_v4(),
    product_id uuid not null references products(id) on delete cascade,
    sku varchar(80) not null,
    name varchar(160) not null,
    price numeric(19,2) not null check (price >= 0),
    compare_at_price numeric(19,2),
    stock_quantity integer not null check (stock_quantity >= 0),
    version bigint not null default 0,
    constraint uk_product_variants_sku unique (sku),
    constraint chk_variant_compare_price check (compare_at_price is null or compare_at_price >= price)
);

create index idx_product_variants_product on product_variants(product_id);
create index idx_product_variants_available on product_variants(product_id, price) where stock_quantity > 0;

create table product_variant_attributes (
    variant_id uuid not null references product_variants(id) on delete cascade,
    attribute_name varchar(80) not null,
    attribute_value varchar(160) not null,
    primary key (variant_id, attribute_name)
);

insert into product_variants (product_id, sku, name, price, stock_quantity)
select id, 'LEGACY-' || upper(substr(replace(id::text, '-', ''), 1, 12)), 'Standard', price, stock_quantity
from products;
