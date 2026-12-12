-- Migration 141: bind first Admin UAT bootstrap to the authenticated Neon Auth JWT subject.
-- UAT-only; do not apply to Production without separate owner approval.
BEGIN;

CREATE OR REPLACE FUNCTION public.pke_bootstrap_first_neon_auth_admin(p_auth_user_id uuid)
RETURNS TABLE (user_id uuid, email text, bootstrap_state text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'neon_auth'
AS $function$
DECLARE
  v_auth_count integer;
BEGIN
  IF p_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'authenticated Neon Auth identity is required' USING ERRCODE = '42501';
  END IF;

  -- Idempotency is restricted to the exact identity already linked as the
  -- active PKE Admin. A different authenticated user cannot query success.
  IF EXISTS (
    SELECT 1 FROM public.users
     WHERE role::text = 'admin'
       AND is_active IS TRUE
       AND neon_auth_user_id = p_auth_user_id
  ) THEN
    RETURN QUERY
      SELECT u.id, u.email, 'already_bootstrapped'::text
        FROM public.users u
       WHERE u.role::text = 'admin'
         AND u.is_active IS TRUE
         AND u.neon_auth_user_id = p_auth_user_id
       LIMIT 1;
    RETURN;
  END IF;

  -- Bind the verified bearer-token subject to the one pending PKE Admin,
  -- its independent active approver, and the signed provider user.created receipt.
  SELECT count(*)::integer
    INTO v_auth_count
    FROM neon_auth."user" au
   WHERE au.id = p_auth_user_id
     AND au."emailVerified" IS TRUE
     AND COALESCE(au.banned, false) IS FALSE
     AND EXISTS (
       SELECT 1
         FROM public.users pu
        WHERE lower(pu.email) = lower(au.email)
          AND pu.role::text = 'admin'
          AND pu.is_active IS FALSE
          AND (pu.neon_auth_user_id IS NULL OR pu.neon_auth_user_id = au.id)
          AND EXISTS (
            SELECT 1
              FROM public.approval_events ae
             WHERE ae.entity_type = 'user'
               AND ae.entity_id = pu.id
               AND ae.action = 'admin_user_provisioned'
               AND ae.status = 'pending'
               AND EXISTS (
                 SELECT 1
                   FROM public.users approver
                  WHERE approver.id = ae.approved_by
                    AND approver.role::text = 'admin'
                    AND approver.is_active IS TRUE
                    AND approver.id <> pu.id
               )
          )
          AND EXISTS (
            SELECT 1
              FROM public.neon_auth_webhook_receipts nr
             WHERE nr.auth_user_id = au.id
               AND lower(nr.email) = lower(au.email)
               AND nr.event_type = 'user.created'
          )
     );

  IF v_auth_count <> 1 THEN
    RAISE EXCEPTION 'authenticated Neon Auth identity is not the uniquely approved pending PKE Admin'
      USING ERRCODE = '42501';
  END IF;

  -- The existing guarded bootstrap remains the single writer. It repeats all
  -- eligibility/approval checks and records the original audit trail.
  RETURN QUERY
    SELECT * FROM public.pke_bootstrap_first_neon_auth_admin();
END;
$function$;

-- Only the API runtime can call the session-bound wrapper. The legacy
-- no-argument function is callable only inside the SECURITY DEFINER wrapper.
REVOKE EXECUTE ON FUNCTION public.pke_bootstrap_first_neon_auth_admin() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.pke_bootstrap_first_neon_auth_admin() FROM app_runtime_secure;
GRANT EXECUTE ON FUNCTION public.pke_bootstrap_first_neon_auth_admin(uuid) TO app_runtime_secure;

DO $verify$
BEGIN
  IF has_function_privilege('app_runtime_secure', 'public.pke_bootstrap_first_neon_auth_admin(uuid)', 'EXECUTE') IS NOT TRUE THEN
    RAISE EXCEPTION 'Runtime must execute the session-bound first Admin bootstrap function';
  END IF;
  IF has_function_privilege('app_runtime_secure', 'public.pke_bootstrap_first_neon_auth_admin()', 'EXECUTE') IS TRUE THEN
    RAISE EXCEPTION 'Runtime must not execute the retired no-argument bootstrap function';
  END IF;
  IF has_function_privilege('public', 'public.pke_bootstrap_first_neon_auth_admin(uuid)', 'EXECUTE') IS TRUE THEN
    RAISE EXCEPTION 'PUBLIC must not execute the session-bound first Admin bootstrap function';
  END IF;
END;
$verify$;

COMMIT;
