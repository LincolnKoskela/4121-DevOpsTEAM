BEGIN;

CREATE TABLE IF NOT EXISTS public.incident_reviews (
    incident_id UUID PRIMARY KEY,
    business_impact TEXT NOT NULL DEFAULT '',
    root_cause TEXT NOT NULL DEFAULT '',
    resolution_summary TEXT NOT NULL DEFAULT '',
    corrective_actions TEXT NOT NULL DEFAULT '',
    lessons_learned TEXT NOT NULL DEFAULT '',
    follow_up_owner TEXT NOT NULL DEFAULT '',
    follow_up_deadline DATE,
    revision INTEGER NOT NULL DEFAULT 1
        CHECK (revision >= 1),
    updated_by TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMIT;
