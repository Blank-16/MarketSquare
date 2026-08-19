ALTER TABLE refresh_sessions ADD COLUMN family_id uuid;
UPDATE refresh_sessions SET family_id = id;
ALTER TABLE refresh_sessions ALTER COLUMN family_id SET NOT NULL;
ALTER TABLE refresh_sessions ADD COLUMN version bigint NOT NULL DEFAULT 0;

CREATE INDEX idx_refresh_sessions_family ON refresh_sessions(family_id);
