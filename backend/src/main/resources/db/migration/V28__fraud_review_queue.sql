ALTER TABLE orders
    ADD COLUMN fulfillment_hold boolean NOT NULL DEFAULT false;

CREATE TABLE fraud_reviews (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id uuid NOT NULL UNIQUE REFERENCES orders(id),
    status varchar(24) NOT NULL,
    policy_version varchar(32) NOT NULL,
    risk_score integer NOT NULL,
    reviewed_by uuid REFERENCES users(id),
    decision_reason varchar(500),
    reviewed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    version bigint NOT NULL DEFAULT 0,
    CONSTRAINT fraud_reviews_status_check
        CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
    CONSTRAINT fraud_reviews_score_check CHECK (risk_score BETWEEN 0 AND 100),
    CONSTRAINT fraud_reviews_decision_check CHECK (
        (status = 'PENDING' AND reviewed_by IS NULL AND decision_reason IS NULL AND reviewed_at IS NULL)
        OR
        (status IN ('APPROVED', 'REJECTED') AND reviewed_by IS NOT NULL
            AND decision_reason IS NOT NULL AND reviewed_at IS NOT NULL)
        OR
        (status = 'CANCELLED' AND reviewed_by IS NULL
            AND decision_reason IS NOT NULL AND reviewed_at IS NOT NULL)
    )
);

CREATE INDEX idx_fraud_reviews_queue
    ON fraud_reviews (status, created_at DESC, id DESC);

CREATE TABLE fraud_review_signals (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    review_id uuid NOT NULL REFERENCES fraud_reviews(id) ON DELETE CASCADE,
    signal_code varchar(40) NOT NULL,
    points integer NOT NULL,
    evidence varchar(255) NOT NULL,
    CONSTRAINT fraud_review_signal_points_check CHECK (points BETWEEN 1 AND 100),
    CONSTRAINT fraud_review_signal_unique UNIQUE (review_id, signal_code)
);

CREATE INDEX idx_fraud_review_signals_review
    ON fraud_review_signals (review_id);
