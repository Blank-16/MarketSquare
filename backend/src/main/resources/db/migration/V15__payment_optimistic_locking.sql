ALTER TABLE payments ADD COLUMN version bigint NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX uk_payments_stripe_session ON payments(stripe_session_id);
