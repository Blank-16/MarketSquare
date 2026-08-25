create table support_tickets (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid not null references users(id),
    order_id uuid references orders(id),
    category varchar(20) not null check (category in ('ORDER', 'PAYMENT', 'RETURN', 'ACCOUNT', 'PRODUCT', 'OTHER')),
    status varchar(20) not null default 'OPEN' check (status in ('OPEN', 'IN_PROGRESS', 'RESOLVED')),
    subject varchar(160) not null,
    message text not null,
    admin_response text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index idx_support_tickets_user_updated on support_tickets(user_id, updated_at desc);
create index idx_support_tickets_status_updated on support_tickets(status, updated_at desc);
