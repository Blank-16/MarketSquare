CREATE TABLE staff_mfa_credentials (
    user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    encrypted_secret bytea NOT NULL,
    secret_nonce bytea NOT NULL,
    status varchar(24) NOT NULL,
    last_verified_counter bigint,
    failed_attempts integer NOT NULL DEFAULT 0,
    blocked_until timestamptz,
    enabled_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT staff_mfa_status_check CHECK (status IN ('PENDING', 'ENABLED')),
    CONSTRAINT staff_mfa_counter_nonnegative
        CHECK (last_verified_counter IS NULL OR last_verified_counter >= 0),
    CONSTRAINT staff_mfa_failed_attempts_range CHECK (failed_attempts BETWEEN 0 AND 9),
    CONSTRAINT staff_mfa_secret_length CHECK (octet_length(encrypted_secret) >= 32),
    CONSTRAINT staff_mfa_nonce_length CHECK (octet_length(secret_nonce) = 12),
    CONSTRAINT staff_mfa_enabled_state_check CHECK (
        (status = 'PENDING' AND enabled_at IS NULL)
        OR (status = 'ENABLED' AND enabled_at IS NOT NULL)
    )
);

CREATE TABLE staff_mfa_recovery_codes (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id uuid NOT NULL REFERENCES staff_mfa_credentials(user_id) ON DELETE CASCADE,
    code_hash char(64) NOT NULL,
    used_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT staff_mfa_recovery_code_unique UNIQUE (user_id, code_hash)
);

CREATE INDEX idx_staff_mfa_recovery_codes_unused
    ON staff_mfa_recovery_codes (user_id, code_hash)
    WHERE used_at IS NULL;
