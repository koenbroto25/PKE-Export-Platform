-- Migration 139: expose only the unique pending Admin email to the isolated
-- UAT application runtime without weakening table-level RLS.
-- Apply to the isolated persistent-Auth UAT branch only. Do not apply to Production.

BEGIN;

CREATE OR REPLACE FUNCTION public.pke_get_pending_first_admin_identity()
RETURNS TABLE (email text, name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
  WITH eligible AS (
    SELECT u.email::text AS pending_email,
           u.name::text AS pending_name
      FROM public.users AS u
     WHERE u.role::text = 'admin'
       AND u.is_active IS FALSE
       AND u.neon_auth_user_id IS NULL
       AND u.password_hash IS NULL
       AND EXISTS (
         SELECT 1
           FROM public.approval_events AS ae
           JOIN public.users AS approver ON approver.id = ae.approved_by
          WHERE ae.entity_type = 'user'
            AND ae.entity_id = u.id
            AND ae.action = 'admin_user_provisioned'
            AND ae.status = 'pending'
            AND approver.role::text = 'admin'
            AND approver.is_active IS TRUE
       )
  ),
  eligible_count AS (
    SELECT count(*)::integer AS total
      FROM eligible
  )
  SELECT e.pending_email, e.pending_name
    FROM eligible AS e
    CROSS JOIN eligible_count AS c
   WHERE c.total = 1
   LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION public.pke_get_pending_first_admin_identity() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pke_get_pending_first_admin_identity() FROM anonymous;
REVOKE ALL ON FUNCTION public.pke_get_pending_first_admin_identity() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.pke_get_pending_first_admin_identity() TO app_runtime_secure;

COMMIT;
