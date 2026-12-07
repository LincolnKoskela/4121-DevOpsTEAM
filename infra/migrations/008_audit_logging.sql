BEGIN;

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    actor_id UUID,

    actor_username TEXT,

    actor_role TEXT,

    category TEXT NOT NULL CHECK (
        category IN (
            'incident',
            'alert',
            'administration',
            'profile',
            'authentication'
        )
    ),

    action TEXT NOT NULL,

    resource_type TEXT NOT NULL,

    resource_id UUID,

    incident_id UUID,

    outcome TEXT NOT NULL DEFAULT 'success'
        CHECK (outcome IN ('success', 'failure', 'denied')),

    details JSONB NOT NULL DEFAULT '{}',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_created_at
    ON public.audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_incident
    ON public.audit_logs (incident_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_actor
    ON public.audit_logs (actor_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_category
    ON public.audit_logs (category, created_at DESC);

COMMIT;
