create table promotions (
    id uuid primary key default uuid_generate_v4(),
    code varchar(40) not null unique,
    name varchar(160) not null,
    type varchar(20) not null check (type in ('PERCENT', 'FIXED')),
    discount_value numeric(19,2) not null check (discount_value > 0),
    minimum_subtotal numeric(19,2) not null default 0 check (minimum_subtotal >= 0),
    starts_at timestamptz not null,
    ends_at timestamptz not null,
    active boolean not null default true,
    check (ends_at > starts_at),
    check (type <> 'PERCENT' or discount_value <= 100)
);

insert into promotions (code, name, type, discount_value, minimum_subtotal, starts_at, ends_at)
values ('WELCOME10', 'Welcome offer', 'PERCENT', 10, 25, now() - interval '1 day', now() + interval '2 years');
