-- PKE Migration 142: dedicated Platform Admin PM candidate provisioning.
-- Creates a pending PKE account with role=pm; Auth identity linking and activation
-- remain separate gates and must complete before PM appointment.
BEGIN;

CREATE OR REPLACE FUNCTION public.pke_admin_provision_pm_candidate(
  p_email text,
  p_name text,
  p_reason text
)
RETURNS TABLE (
  user_id uuid,
  email text,
  name text,
  role text,
  is_active boolean,
  neon_auth_user_id uuid,
  provisioning_state text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_actor_id uuid := public.pke_current_user_id();
  v_email text := lower(btrim(COALESCE(p_email, '')));
  v_name text := btrim(COALESCE(p_name, ''));
  v_reason text := btrim(COALESCE(p_reason, ''));
  v_user public.users%ROWTYPE;
  v_count integer;
BEGIN
  IF NOT public.pke_is_platform_admin() THEN
    RAISE EXCEPTION 'platform admin required' USING ERRCODE = '42501';
  END IF;
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'admin actor context is required' USING ERRCODE = '42501';
  END IF;
  IF v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
    RAISE EXCEPTION 'valid email is required' USING ERRCODE = '22023';
  END IF;
  IF length(v_name) < 2 OR length(v_name) > 160 THEN
    RAISE EXCEPTION 'name length must be 2 to 160 characters' USING ERRCODE = '22023';
  END IF;
  IF length(v_reason) < 5 OR length(v_reason) > 500 THEN
    RAISE EXCEPTION 'audit reason length must be 5 to 500 characters' USING ERRCODE = '22023';
  END IF;

  SELECT count(*)::integer INTO v_count
    FROM public.users AS existing_user
   WHERE lower(existing_user.email) = v_email;
  IF v_count > 1 THEN
    RAISE EXCEPTION 'email matches multiple existing PKE accounts' USING ERRCODE = '23505';
  END IF;

  SELECT existing_user.* INTO v_user
    FROM public.users AS existing_user
   WHERE lower(existing_user.email) = v_email
   FOR UPDATE;

  IF FOUND THEN
    IF v_user.role::text IS DISTINCT FROM 'pm'
       OR v_user.neon_auth_user_id IS NOT NULL
       OR v_user.is_active IS DISTINCT FROM false
       OR v_user.password_hash IS NOT NULL THEN
      RAISE EXCEPTION 'existing account is not an eligible pending PM candidate' USING ERRCODE = '23505';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.approval_events ae
       WHERE ae.entity_type = 'user'
         AND ae.entity_id = v_user.id
         AND ae.action = 'admin_user_provisioned'
         AND ae.status = 'pending'
    ) THEN
      RAISE EXCEPTION 'pending PM candidate lacks its provisioning audit record' USING ERRCODE = '23505';
    END IF;
    RETURN QUERY SELECT v_user.id, v_user.email, v_user.name, v_user.role::text,
                        v_user.is_active, v_user.neon_auth_user_id, 'pending_auth'::text;
    RETURN;
  END IF;

  INSERT INTO public.users (email, name, role, password_hash, is_active, created_at, updated_at)
  VALUES (v_email, v_name, 'pm', NULL, false, now(), now())
  RETURNING * INTO v_user;

  INSERT INTO public.approval_events
    (entity_type, entity_id, action, approved_by, status, project_id, created_at, updated_at)
  VALUES
    ('user', v_user.id, 'admin_user_provisioned', v_actor_id, 'pending', NULL, now(), now());

  INSERT INTO public.audit_events
    (actor_user_id, actor_type, actor_role, action, target_type, target_id,
     reason, after_snapshot, metadata, outcome)
  VALUES
    (v_actor_id, 'user', 'admin', 'user.pm_candidate_provisioned', 'user', v_user.id,
     v_reason,
     jsonb_build_object('email', v_email, 'name', v_name, 'role', 'pm',
                        'is_active', false, 'auth_linked', false),
     jsonb_build_object('provisioning_state', 'pending_auth'),
     'success');

  RETURN QUERY SELECT v_user.id, v_user.email, v_user.name, v_user.role::text,
                      v_user.is_active, v_user.neon_auth_user_id, 'pending_auth'::text;
END;
$function$;

REVOKE ALL ON FUNCTION public.pke_admin_provision_pm_candidate(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pke_admin_provision_pm_candidate(text, text, text) TO app_runtime_secure;

DO $verify$
BEGIN
  IF has_function_privilege('app_runtime_secure', 'public.pke_admin_provision_pm_candidate(text,text,text)', 'EXECUTE') IS NOT TRUE THEN
    RAISE EXCEPTION 'app_runtime_secure must execute PM candidate provisioning';
  END IF;
  IF has_function_privilege('public', 'public.pke_admin_provision_pm_candidate(text,text,text)', 'EXECUTE') IS TRUE THEN
    RAISE EXCEPTION 'PUBLIC must not execute PM candidate provisioning';
  END IF;
END;
$verify$;

COMMIT;
