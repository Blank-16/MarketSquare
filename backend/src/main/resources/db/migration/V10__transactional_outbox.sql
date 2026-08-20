create table outbox_events (
    id uuid primary key default uuid_generate_v4(),
    exchange varchar(120) not null,
    routing_key varchar(160) not null,
    event_type varchar(255) not null,
    payload text not null,
    attempts integer not null default 0,
    processed_at timestamptz,
    next_attempt_at timestamptz not null default now(),
    dead_lettered_at timestamptz,
    created_at timestamptz not null default now(),
    version bigint not null default 0
);

create index idx_outbox_pending on outbox_events(next_attempt_at, created_at)
    where processed_at is null and dead_lettered_at is null;
