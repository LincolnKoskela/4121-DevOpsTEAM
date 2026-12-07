BEGIN;

CREATE TABLE IF NOT EXISTS alert_acknowledgements (
    alert_id UUID PRIMARY KEY,
    acknowledged_by TEXT NOT NULL,
    acknowledged_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMIT;
