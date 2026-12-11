-- Migration 140: make PKE's pre-provisioned Admin role authoritative during
-- first-Admin bootstrap. Neon Auth sign-up defaults to provider role `user`;
-- the signed, verified identity is promoted only in PKE after matching the
-- sole pending PKE Admin row and independent active Admin approval.
-- UAT-only; do not apply to Production without separate owner approval.

CREATE OR REPLACE FUNCTION public.pke_bootstrap_first_neon_auth_admin()
RETURNS TABLE (user_id uuid, email text, bootstrap_state text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'neon_auth'
AS $function$
DECLARE
  v_auth_id uuid;
  v_email text;
  v_pke_user public.users%ROWTYPE;
  v_auth_count integer;
  v_pending_count integer;
  v_approver_id uuid;
  v_approval_count integer;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.users
     WHERE role::text = 'admin'
       AND is_active = true
       AND neon_auth_user_id IS NOT NULL
  ) THEN
    RETURN QUERY
      SELECT u.id, u.email, 'already_bootstrapped'::text
        FROM public.users u
       WHERE u.role::text = 'admin'
         AND u.is_active = true
         AND u.neon_auth_user_id IS NOT NULL
       ORDER BY u.created_at
       LIMIT 1;
    RETURN;
  END IF;

  SELECT count(*)::integer INTO v_auth_count
    FROM neon_auth."user" au
   WHERE au."emailVerified" IS TRUE
     AND COALESCE(au.banned, false) IS FALSE
     AND EXISTS (
       SELECT 1 FROM public.users pu
        WHERE lower(pu.email) = lower(au.email)
          AND pu.role::text = 'admin'
          AND pu.is_active = false
          AND (pu.neon_auth_user_id IS NULL OR pu.neon_auth_user_id = au.id)
          AND EXISTS (
            SELECT 1 FROM public.approval_events ae
             WHERE ae.entity_type = 'user'
               AND ae.entity_id = pu.id
               AND ae.action = 'admin_user_provisioned'
               AND ae.status = 'pending'
          )
          AND EXISTS (
            SELECT 1 FROM public.neon_auth_webhook_receipts nr
             WHERE nr.auth_user_id = au.id
               AND lower(nr.email) = lower(au.email)
               AND nr.event_type = 'user.created'
          )
     );

  IF v_auth_count <> 1 THEN
    RAISE EXCEPTION 'exactly one verified Neon Auth identity must match the pending PKE Admin' USING ERRCODE = 'P0002';
  END IF;

  SELECT au.id, lower(au.email)
    INTO v_auth_id, v_email
    FROM neon_auth."user" au
   WHERE au."emailVerified" IS TRUE
     AND COALESCE(au.banned, false) IS FALSE
     AND EXISTS (
       SELECT 1 FROM public.users pu
        WHERE lower(pu.email) = lower(au.email)
          AND pu.role::text = 'admin'
          AND pu.is_active = false
          AND (pu.neon_auth_user_id IS NULL OR pu.neon_auth_user_id = au.id)
          AND EXISTS (
            SELECT 1 FROM public.approval_events ae
             WHERE ae.entity_type = 'user'
               AND ae.entity_id = pu.id
               AND ae.action = 'admin_user_provisioned'
               AND ae.status = 'pending'
          )
          AND EXISTS (
            SELECT 1 FROM public.neon_auth_webhook_receipts nr
             WHERE nr.auth_user_id = au.id
               AND lower(nr.email) = lower(au.email)
               AND nr.event_type = 'user.created'
          )
     )
   LIMIT 1;

  SELECT u.* INTO v_pke_user
    FROM public.users AS u
   WHERE lower(u.email) = v_email
     AND u.role::text = 'admin'
     AND u.is_active = false
     AND (u.neon_auth_user_id IS NULL OR u.neon_auth_user_id = v_auth_id)
   FOR UPDATE OF u;

  GET DIAGNOSTICS v_pending_count = ROW_COUNT;
  IF v_pending_count <> 1 THEN
    RAISE EXCEPTION 'exactly one pending PKE Admin row is required' USING ERRCODE = 'P0002';
  END IF;

  SELECT count(*)::integer INTO v_approval_count
    FROM public.approval_events ae
    JOIN public.users approver ON approver.id = ae.approved_by
   WHERE ae.entity_type = 'user'
     AND ae.entity_id = v_pke_user.id
     AND ae.action = 'admin_user_provisioned'
     AND ae.status = 'pending'
     AND approver.role::text = 'admin'
     AND approver.is_active IS TRUE;

  IF v_approval_count <> 1 THEN
    RAISE EXCEPTION 'exactly one active Admin approver must exist for first-Admin bootstrap' USING ERRCODE = '42501';
  END IF;

  SELECT ae.approved_by INTO v_approver_id
    FROM public.approval_events ae
    JOIN public.users approver ON approver.id = ae.approved_by
   WHERE ae.entity_type = 'user'
     AND ae.entity_id = v_pke_user.id
     AND ae.action = 'admin_user_provisioned'
     AND ae.status = 'pending'
     AND approver.role::text = 'admin'
     AND approver.is_active IS TRUE
   LIMIT 1
   FOR UPDATE OF ae;

  IF v_approver_id IS NULL OR v_approver_id = v_pke_user.id THEN
    RAISE EXCEPTION 'bootstrap approver must be an independent active Admin' USING ERRCODE = '42501';
  END IF;

  UPDATE public.users
     SET neon_auth_user_id = v_auth_id,
         is_active = true,
         updated_at = now()
   WHERE id = v_pke_user.id
     AND (neon_auth_user_id IS NULL OR neon_auth_user_id = v_auth_id)
     AND is_active = false;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'pending PKE Admin changed during bootstrap' USING ERRCODE = '40001';
  END IF;

  UPDATE public.approval_events
     SET status = 'succeeded', updated_at = now()
   WHERE entity_type = 'user'
     AND entity_id = v_pke_user.id
     AND action = 'admin_user_provisioned'
     AND status = 'pending';

  INSERT INTO public.approval_events
    (entity_type, entity_id, action, approved_by, status, project_id, created_at, updated_at)
  VALUES
    ('user', v_pke_user.id, 'neon_auth_first_admin_bootstrapped',
     v_approver_id, 'succeeded', NULL, now(), now());

  INSERT INTO public.audit_events
    (actor_user_id, actor_type, actor_role, action, target_type, target_id,
     reason, before_snapshot, after_snapshot, metadata, outcome)
  VALUES
    (v_approver_id, 'user', 'admin', 'user.first_admin_bootstrapped', 'user', v_pke_user.id,
     'One-time UAT bootstrap approved by the original active PKE Admin provisioner',
     jsonb_build_object('is_active', false, 'neon_auth_user_id', v_pke_user.neon_auth_user_id),
     jsonb_build_object('is_active', true, 'neon_auth_user_id', v_auth_id),
     jsonb_build_object('source', 'neon_auth_verified_admin', 'email', v_email,
                        'provisioning_approver_user_id', v_approver_id),
     'success');

  RETURN QUERY SELECT v_pke_user.id, v_email, 'bootstrapped'::text;
END;
$function$;
