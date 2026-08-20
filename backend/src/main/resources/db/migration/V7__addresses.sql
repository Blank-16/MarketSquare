create table addresses (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid not null references users(id) on delete cascade,
    label varchar(40) not null,
    full_name varchar(160) not null,
    line_one varchar(240) not null,
    line_two varchar(240),
    city varchar(120) not null,
    region varchar(120) not null,
    postal_code varchar(32) not null,
    country_code char(2) not null,
    phone varchar(32) not null,
    is_default boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index idx_addresses_user on addresses(user_id, is_default desc, created_at desc);
create unique index uk_addresses_default_per_user on addresses(user_id) where is_default;
