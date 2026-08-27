ALTER TABLE users
    ADD COLUMN account_status varchar(24) NOT NULL DEFAULT 'ACTIVE';

ALTER TABLE users
    ADD CONSTRAINT users_account_status_check
    CHECK (account_status IN ('ACTIVE', 'DISABLED'));

CREATE TABLE admin_invitations (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    email varchar(255) NOT NULL,
    invited_role varchar(24) NOT NULL,
    token_hash char(64) NOT NULL UNIQUE,
    invited_by uuid NOT NULL REFERENCES users(id),
    expires_at timestamptz NOT NULL,
    accepted_at timestamptz,
    revoked_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT admin_invitations_role_check
        CHECK (invited_role IN ('ADMIN', 'SUPER_ADMIN')),
    CONSTRAINT admin_invitations_terminal_state_check
        CHECK (accepted_at IS NULL OR revoked_at IS NULL)
);

CREATE INDEX idx_admin_invitations_email_created
    ON admin_invitations (lower(email), created_at DESC);
CREATE INDEX idx_admin_invitations_active
    ON admin_invitations (expires_at)
    WHERE accepted_at IS NULL AND revoked_at IS NULL;

CREATE TABLE admin_audit_events (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    actor_user_id uuid NOT NULL REFERENCES users(id),
    action varchar(80) NOT NULL,
    target_type varchar(80) NOT NULL,
    target_id varchar(120) NOT NULL,
    reason varchar(500) NOT NULL,
    previous_state varchar(80),
    new_state varchar(80),
    correlation_id varchar(64) NOT NULL,
    source_ip varchar(64) NOT NULL,
    user_agent varchar(512) NOT NULL,
    occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_admin_audit_events_occurred
    ON admin_audit_events (occurred_at DESC, id DESC);
CREATE INDEX idx_admin_audit_events_actor
    ON admin_audit_events (actor_user_id, occurred_at DESC);
CREATE INDEX idx_admin_audit_events_target
    ON admin_audit_events (target_type, target_id, occurred_at DESC);

CREATE FUNCTION prevent_admin_audit_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'admin audit events are append-only';
END;
$$;

CREATE TRIGGER admin_audit_events_append_only
BEFORE UPDATE OR DELETE ON admin_audit_events
FOR EACH ROW EXECUTE FUNCTION prevent_admin_audit_mutation();
