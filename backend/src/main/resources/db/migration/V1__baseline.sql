-- V1__baseline.sql (Flyway migration)

create extension if not exists "uuid-ossp";

create table users (
    id uuid primary key default uuid_generate_v4(),
    email varchar(255) not null unique,
    password_hash varchar(255) not null,
    role varchar(20) not null check (role in ('BUYER', 'SELLER', 'ADMIN')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table sellers (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid not null references users(id),
    store_name varchar(255) not null,
    status varchar(20) not null check (status in ('PENDING', 'APPROVED', 'SUSPENDED')),
    average_rating numeric(3,2) not null default 0,
    total_orders integer not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table categories (
    id uuid primary key default uuid_generate_v4(),
    name varchar(255) not null,
    parent_id uuid references categories(id),
    slug varchar(255) not null unique
);

create table products (
    id uuid primary key default uuid_generate_v4(),
    seller_id uuid not null references sellers(id),
    category_id uuid not null references categories(id),
    title varchar(255) not null,
    description text not null,
    price numeric(10,2) not null check (price >= 0),
    stock_quantity integer not null check (stock_quantity >= 0),
    status varchar(20) not null check (status in ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
    version bigint not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index idx_products_category on products(category_id);
create index idx_products_seller on products(seller_id);



create table product_images (
    id uuid primary key default uuid_generate_v4(),
    product_id uuid not null references products(id) on delete cascade,
    url text not null,
    display_order smallint not null default 0
);

create table carts (
    id uuid primary key default uuid_generate_v4(),
    buyer_id uuid not null references users(id) unique,
    updated_at timestamptz not null default now()
);
-- live cart contents are Redis-backed (see cart module); this table persists
-- only the cart identity for audit/reconciliation, not line items.

create table orders (
    id uuid primary key default uuid_generate_v4(),
    buyer_id uuid not null references users(id),
    status varchar(20) not null check (status in ('PENDING', 'CONFIRMED', 'CANCELLED', 'DELIVERED')),
    total numeric(10,2) not null check (total >= 0),
    stripe_payment_intent_id varchar(255),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index idx_orders_buyer on orders(buyer_id, status);

create table order_items (
    id uuid primary key default uuid_generate_v4(),
    order_id uuid not null references orders(id) on delete cascade,
    product_id uuid not null references products(id),
    seller_id uuid not null references sellers(id),
    unit_price numeric(10,2) not null,
    quantity integer not null check (quantity > 0)
);

create table reviews (
    id uuid primary key default uuid_generate_v4(),
    product_id uuid not null references products(id),
    buyer_id uuid not null references users(id),
    order_item_id uuid not null references order_items(id),
    rating smallint not null check (rating between 1 and 5),
    comment text,
    verified_purchase boolean not null default true,
    moderation_status varchar(20) not null default 'APPROVED' check (moderation_status in ('PENDING', 'APPROVED', 'REJECTED')),
    created_at timestamptz not null default now(),
    unique (buyer_id, order_item_id)
);

create table payments (
    id uuid primary key default uuid_generate_v4(),
    order_id uuid not null references orders(id),
    stripe_session_id varchar(255) not null,
    status varchar(20) not null check (status in ('CREATED', 'CAPTURED', 'FAILED')),
    amount numeric(10,2) not null,
    created_at timestamptz not null default now()
);

create table wishlists (
    id uuid primary key default uuid_generate_v4(),
    buyer_id uuid not null references users(id),
    product_id uuid not null references products(id),
    created_at timestamptz not null default now(),
    unique (buyer_id, product_id)
);

-- refreshed every 15 minutes by a scheduled job; powers "most popular in category"
create materialized view popular_products as
select
    p.category_id,
    oi.product_id,
    count(*) as order_count
from order_items oi
join orders o on o.id = oi.order_id and o.status in ('CONFIRMED', 'DELIVERED')
join products p on p.id = oi.product_id
group by p.category_id, oi.product_id;

create index idx_popular_products_category on popular_products(category_id, order_count desc);
create index idx_popular_products_product on popular_products(product_id);
