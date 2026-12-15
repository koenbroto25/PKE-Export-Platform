-- PKE PM Candidate Registry (Migration 144)
-- Prepared review-only migration; do not apply to Production without separate owner approval.
-- Reuses approval_events. No new business table.
-- Transaction-wrapped with post-condition grant verification.

BEGIN;

CREATE INDEX IF NOT EXISTS idx_approval_events_pm_provisioned_user
  ON public.approval_events (entity_id, created_at DESC)
  WHERE entity_type = 'user'
    AND action = 'admin_user_provisioned';

CREATE OR REPLACE FUNCTION public.pke_admin_list_pm_candidates(
  p_limit integer DEFAULT 100,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  user_id uuid,
  email text,
  name text,
  role text,
  is_active boolean,
  neon_auth_user_id uuid,
  provisioned_at timestamptz,
  provisioned_by uuid,
  candidate_state text,
  active_appointment_id uuid
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_actor_id uuid := public.pke_current_user_id();
BEGIN
  IF NOT public.pke_is_platform_admin() OR v_actor_id IS NULL THEN
    RAISE EXCEPTION 'platform admin required'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT
      u.id,
      u.email,
      u.name,
      u.role::text,
      u.is_active,
      u.neon_auth_user_id,
      provisioned.created_at,
      provisioned.approved_by,
      CASE
        WHEN active_appointment.id IS NOT NULL THEN 'appointed'
        WHEN u.neon_auth_user_id IS NULL AND u.is_active = false THEN 'pending_auth'
        WHEN u.neon_auth_user_id IS NOT NULL AND u.is_active = false THEN 'linked_pending_activation'
        WHEN u.neon_auth_user_id IS NULL AND u.is_active = true THEN 'active_unlinked'
        ELSE 'ready_for_appointment'
      END,
      active_appointment.id
    FROM public.users AS u
    JOIN LATERAL (
      SELECT ae.created_at, ae.approved_by
      FROM public.approval_events AS ae
      WHERE ae.entity_type = 'user'
        AND ae.entity_id = u.id
        AND ae.action = 'admin_user_provisioned'
      ORDER BY ae.created_at DESC, ae.id DESC
      LIMIT 1
    ) AS provisioned ON true
    LEFT JOIN LATERAL (
      SELECT pa.id
      FROM public.pm_appointments AS pa
      WHERE pa.user_id = u.id
        AND pa.status = 'active'
      ORDER BY pa.appointed_at DESC, pa.id
      LIMIT 1
    ) AS active_appointment ON true
    ORDER BY provisioned.created_at DESC, u.id
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 100), 200))
    OFFSET GREATEST(0, COALESCE(p_offset, 0));
END;
$function$;

REVOKE ALL ON FUNCTION
  public.pke_admin_list_pm_candidates(integer, integer)
  FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
  public.pke_admin_list_pm_candidates(integer, integer)
  TO app_runtime_secure;

DO $verify$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc
      WHERE proname = 'pke_admin_list_pm_candidates'
        AND prosecdef = true
        AND proconfig::text LIKE '%pg_catalog%public%'
  ) THEN
    RAISE EXCEPTION 'pke_admin_list_pm_candidates must be SECURITY DEFINER with search_path = pg_catalog, public';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_proc AS p
    CROSS JOIN LATERAL aclexplode(
      COALESCE(p.proacl, acldefault('f', p.proowner))
    ) AS acl(grantor, grantee, privilege_type, is_grantable)
    WHERE p.oid = 'public.pke_admin_list_pm_candidates(integer,integer)'::regprocedure
      AND acl.grantee = 0
      AND acl.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'pke_admin_list_pm_candidates must not grant EXECUTE to PUBLIC';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_proc AS p
    CROSS JOIN LATERAL aclexplode(
      COALESCE(p.proacl, acldefault('f', p.proowner))
    ) AS acl(grantor, grantee, privilege_type, is_grantable)
    WHERE p.oid = 'public.pke_admin_list_pm_candidates(integer,integer)'::regprocedure
      AND acl.grantee = (SELECT oid FROM pg_roles WHERE rolname = 'app_runtime_secure')
      AND acl.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'pke_admin_list_pm_candidates must grant EXECUTE to app_runtime_secure';
  END IF;
END;
$verify$;

COMMIT;
