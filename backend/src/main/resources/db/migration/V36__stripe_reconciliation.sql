-- One row per hour. The primary key is the lease: every instance tries to insert the current hour
-- and only the one that succeeds runs the Stripe comparison.
create table stripe_reconciliation_runs
(
    bucket           timestamptz primary key,
    started_at       timestamptz  not null,
    finished_at      timestamptz,
    status           varchar(16)  not null default 'RUNNING',
    sessions_checked integer,
    findings         integer,
    error            varchar(500)
);

-- Differences between Stripe and the local payment tables. A finding is created when first seen,
-- refreshed on every run that still sees it and resolved by the first run that does not.
create table stripe_reconciliation_findings
(
    id                 uuid primary key default uuid_generate_v4(),
    stripe_session_id  varchar(255) not null,
    finding_type       varchar(64)  not null,
    order_id           uuid,
    detail             varchar(500) not null,
    session_created_at timestamptz  not null,
    first_seen_at      timestamptz  not null,
    last_seen_at       timestamptz  not null,
    resolved_at        timestamptz
);
create unique index uk_stripe_findings_session_type
    on stripe_reconciliation_findings (stripe_session_id, finding_type);
create index idx_stripe_findings_open
    on stripe_reconciliation_findings (first_seen_at) where resolved_at is null;
