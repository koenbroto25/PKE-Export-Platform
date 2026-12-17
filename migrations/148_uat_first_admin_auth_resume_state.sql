-- Migration 148: recover the isolated first-Admin UAT activation after
-- Neon Auth creates and links the account but before email verification/bootstrap.
-- UAT-only; apply only to br-silent-shadow-b3oyv0t0. Never apply to Production.
-- Additive only: this adds one narrowly granted SECURITY DEFINER lookup function.

BEGIN;

CREATE OR REPLACE FUNCTION public.pke_get_pending_first_admin_auth_state()
RETURNS TABLE (
  email text,
  name text,
  auth_account_exists boolean,
  email_verified boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'neon_auth'
AS $function$
  WITH eligible AS (
    SELECT
      u.email::text AS pending_email,
      u.name::text AS pending_name,
      (au.id IS NOT NULL) AS has_auth_account,
      COALESCE(au."emailVerified", false) AS is_email_verified
    FROM public.users AS u
    LEFT JOIN neon_auth."user" AS au
      ON lower(au.email) = lower(u.email)
     AND COALESCE(au.banned, false) IS FALSE
     AND (u.neon_auth_user_id IS NULL OR u.neon_auth_user_id = au.id)
    WHERE u.role::text = 'admin'
      AND u.is_active IS FALSE
      AND u.password_hash IS NULL
      AND (u.neon_auth_user_id IS NULL OR au.id IS NOT NULL)
      AND EXISTS (
        SELECT 1
          FROM public.approval_events AS ae
         WHERE ae.entity_type = 'user'
           AND ae.entity_id = u.id
           AND ae.action = 'admin_user_provisioned'
           AND ae.status IN ('pending', 'succeeded')
           AND EXISTS (
             SELECT 1
               FROM public.users AS approver
              WHERE approver.id = ae.approved_by
                AND approver.role::text = 'admin'
                AND approver.is_active IS TRUE
                AND approver.id <> u.id
           )
      )
      AND (
        SELECT count(DISTINCT approver.id)::integer
          FROM public.approval_events AS ae
          JOIN public.users AS approver ON approver.id = ae.approved_by
         WHERE ae.entity_type = 'user'
           AND ae.entity_id = u.id
           AND ae.action = 'admin_user_provisioned'
           AND ae.status IN ('pending', 'succeeded')
           AND approver.role::text = 'admin'
           AND approver.is_active IS TRUE
           AND approver.id <> u.id
      ) = 1
      AND NOT EXISTS (
        SELECT 1
          FROM public.approval_events AS boot
         WHERE boot.entity_type = 'user'
           AND boot.entity_id = u.id
           AND boot.action = 'neon_auth_first_admin_bootstrapped'
           AND boot.status = 'succeeded'
      )
  ),
  eligible_count AS (
    SELECT count(*)::integer AS total
      FROM eligible
  )
  SELECT
    e.pending_email,
    e.pending_name,
    e.has_auth_account,
    e.is_email_verified
  FROM eligible AS e
  CROSS JOIN eligible_count AS c
  WHERE c.total = 1
  LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION public.pke_get_pending_first_admin_auth_state() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pke_get_pending_first_admin_auth_state() FROM anonymous;
REVOKE ALL ON FUNCTION public.pke_get_pending_first_admin_auth_state() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.pke_get_pending_first_admin_auth_state() TO app_runtime_secure;

COMMIT;
