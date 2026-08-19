create table refresh_sessions (
    id uuid primary key,
    user_id uuid not null references users(id) on delete cascade,
    token_hash char(64) not null,
    expires_at timestamptz not null,
    revoked_at timestamptz
);

create index idx_refresh_sessions_user on refresh_sessions(user_id);
create index idx_refresh_sessions_expiry on refresh_sessions(expires_at);
