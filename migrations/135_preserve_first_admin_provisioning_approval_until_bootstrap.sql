-- Migration 135: keep the original first-Admin provisioning approval pending
-- until pke_bootstrap_first_neon_auth_admin() activates the verified Neon Auth Admin.
-- UAT-only; do not apply to Production without separate owner approval.

CREATE OR REPLACE FUNCTION public.pke_link_neon_auth_identity_from_webhook(
  p_neon_auth_user_id uuid,
  p_email text,
  p_name text,
  p_event_id text
)
RETURNS TABLE (user_id uuid, link_state text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_email text := lower(btrim(COALESCE(p_email, '')));
  v_name text := btrim(COALESCE(p_name, ''));
  v_user public.users%ROWTYPE;
  v_count integer;
  v_actor_id uuid;
  v_first_admin_pending boolean := false;
BEGIN
  IF p_neon_auth_user_id IS NULL
     OR p_event_id IS NULL
     OR length(p_event_id) NOT BETWEEN 1 AND 128
     OR p_event_id !~ '^[A-Za-z0-9][A-Za-z0-9._:-]*$' THEN
    RAISE EXCEPTION 'Auth user id and valid provider event id are required' USING ERRCODE = '22023';
  END IF;
  IF v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
    RAISE EXCEPTION 'valid email is required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_user
    FROM public.users
   WHERE neon_auth_user_id = p_neon_auth_user_id
   LIMIT 1;
  IF FOUND THEN
    IF lower(v_user.email) <> v_email THEN
      RAISE EXCEPTION 'Auth identity is already linked to a different email' USING ERRCODE = '23505';
    END IF;
    RETURN QUERY SELECT v_user.id, 'already_linked'::text;
    RETURN;
  END IF;

  SELECT count(*)::integer INTO v_count
    FROM public.users
   WHERE lower(email) = v_email;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'exactly one pre-provisioned PKE account is required' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_user
    FROM public.users
   WHERE lower(email) = v_email
   FOR UPDATE;

  IF v_user.neon_auth_user_id IS NOT NULL THEN
    RAISE EXCEPTION 'PKE account is already linked to a different Auth identity' USING ERRCODE = '23505';
  END IF;
  IF v_user.is_active IS DISTINCT FROM false OR v_user.password_hash IS NOT NULL THEN
    RAISE EXCEPTION 'PKE account is not in the eligible pending state' USING ERRCODE = '23514';
  END IF;

  SELECT ae.approved_by INTO v_actor_id
    FROM public.approval_events ae
   WHERE ae.entity_type = 'user'
     AND ae.entity_id = v_user.id
     AND ae.action = 'admin_user_provisioned'
     AND ae.status = 'pending'
   ORDER BY ae.created_at DESC
   LIMIT 1;
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'pending PKE provisioning audit record was not found' USING ERRCODE = 'P0002';
  END IF;

  -- The first Admin is a two-stage lifecycle:
  -- (1) signed user.created links the verified provider identity but leaves
  --     the provisioning approval pending and the PKE user inactive;
  -- (2) the dedicated bootstrap function checks emailVerified + Neon Auth
  --     role=admin + receipt + independent active approver, then activates it.
  SELECT
    v_user.role::text = 'admin'
    AND NOT EXISTS (
      SELECT 1
        FROM public.users active_admin
       WHERE active_admin.role::text = 'admin'
         AND active_admin.is_active IS TRUE
         AND active_admin.neon_auth_user_id IS NOT NULL
    )
  INTO v_first_admin_pending;

  UPDATE public.users
     SET neon_auth_user_id = p_neon_auth_user_id,
         name = COALESCE(NULLIF(v_name, ''), name),
         updated_at = now()
   WHERE id = v_user.id
     AND neon_auth_user_id IS NULL
     AND is_active = false
     AND password_hash IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'pending PKE account changed during identity linking' USING ERRCODE = '40001';
  END IF;

  IF NOT v_first_admin_pending THEN
    UPDATE public.approval_events
       SET status = 'succeeded', updated_at = now()
     WHERE entity_type = 'user'
       AND entity_id = v_user.id
       AND action = 'admin_user_provisioned'
       AND status = 'pending';
  END IF;

  INSERT INTO public.approval_events
    (entity_type, entity_id, action, approved_by, status, project_id, created_at, updated_at)
  VALUES
    ('user', v_user.id, 'neon_auth_identity_linked:' || p_event_id,
     v_actor_id, 'succeeded', NULL, now(), now());

  INSERT INTO public.audit_events
    (actor_user_id, actor_type, actor_role, action, target_type, target_id,
     reason, before_snapshot, after_snapshot, metadata, outcome)
  VALUES
    (v_actor_id, 'user', 'admin', 'user.auth_identity_linked', 'user', v_user.id,
     CASE WHEN v_first_admin_pending
       THEN 'Verified Neon Auth user.created webhook; first-Admin activation remains pending'
       ELSE 'Verified Neon Auth user.created webhook'
     END,
     jsonb_build_object('neon_auth_user_id', NULL),
     jsonb_build_object('neon_auth_user_id', p_neon_auth_user_id),
     jsonb_build_object(
       'provider_event_id', p_event_id,
       'first_admin_bootstrap_pending', v_first_admin_pending
     ),
     'success');

  RETURN QUERY
    SELECT v_user.id,
           CASE WHEN v_first_admin_pending
             THEN 'linked_pending_first_admin_bootstrap'::text
             ELSE 'linked'::text
           END;
END;
$function$;
