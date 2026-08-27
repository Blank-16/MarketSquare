ALTER TABLE users
    ADD COLUMN auth_version bigint NOT NULL DEFAULT 0,
    ADD CONSTRAINT users_auth_version_nonnegative CHECK (auth_version >= 0);
