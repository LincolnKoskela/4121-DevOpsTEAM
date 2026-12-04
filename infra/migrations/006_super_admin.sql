BEGIN;

ALTER TABLE public.auth_users
DROP CONSTRAINT auth_users_role_check;

ALTER TABLE public.auth_users
ADD CONSTRAINT auth_users_role_check
CHECK (
    role IN (
        'super-admin',
        'incident-commander',
        'responder',
        'observer'
    )
);

COMMIT;
