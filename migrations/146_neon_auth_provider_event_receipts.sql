-- Migration 146: durable Neon Auth webhook receipts, opaque provider event IDs,
-- UAT-only; do not apply to Production.
-- bounded reconciliation, and one-time first-Admin UAT bootstrap.
-- Additive only. Apply to the isolated persistent-Auth UAT branch first.

BEGIN;

CREATE TABLE IF NOT EXISTS public.neon_auth_webhook_receipts (
  event_id text PRIMARY KEY,
  event_type text NOT NULL CHECK (event_type = 'user.created'),
  auth_user_id uuid NOT NULL,
  email text NOT NULL,
  name text,
  payload_sha256 text NOT NULL CHECK (payload_sha256 ~ '^[0-9a-f]{64}$'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed')),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  received_at timestamptz NOT NULL DEFAULT now(),
  last_attempt_at timestamptz,
  processed_at timestamptz,
  last_error_code text,
  CONSTRAINT neon_auth_webhook_receipts_event_id_length
    CHECK (length(event_id) BETWEEN 1 AND 128)
);

CREATE INDEX IF NOT EXISTS neon_auth_webhook_receipts_pending_idx
  ON public.neon_auth_webhook_receipts (received_at, event_id)
  WHERE status = 'pending';

REVOKE ALL ON TABLE public.neon_auth_webhook_receipts FROM PUBLIC;
REVOKE ALL ON TABLE public.neon_auth_webhook_receipts FROM app_runtime_secure;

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

  UPDATE public.approval_events
     SET status = 'succeeded', updated_at = now()
   WHERE entity_type = 'user'
     AND entity_id = v_user.id
     AND action = 'admin_user_provisioned'
     AND status = 'pending';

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
     'Verified Neon Auth user.created webhook',
     jsonb_build_object('neon_auth_user_id', NULL),
     jsonb_build_object('neon_auth_user_id', p_neon_auth_user_id),
     jsonb_build_object('provider_event_id', p_event_id),
     'success');

  RETURN QUERY SELECT v_user.id, 'linked'::text;
END;
$function$;

CREATE OR REPLACE FUNCTION public.pke_record_neon_auth_user_created(
  p_event_id text,
  p_neon_auth_user_id uuid,
  p_email text,
  p_name text,
  p_payload_sha256 text
)
RETURNS TABLE (receipt_state text, link_state text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_receipt public.neon_auth_webhook_receipts%ROWTYPE;
  v_link_state text := 'pending';
BEGIN
  IF p_event_id IS NULL
     OR length(p_event_id) NOT BETWEEN 1 AND 128
     OR p_event_id !~ '^[A-Za-z0-9][A-Za-z0-9._:-]*$'
     OR p_neon_auth_user_id IS NULL
     OR lower(btrim(COALESCE(p_email, ''))) !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
     OR p_payload_sha256 IS NULL
     OR p_payload_sha256 !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'valid provider event, Auth identity, email and payload hash are required' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.neon_auth_webhook_receipts
    (event_id, event_type, auth_user_id, email, name, payload_sha256, status)
  VALUES
    (p_event_id, 'user.created', p_neon_auth_user_id,
     lower(btrim(p_email)), NULLIF(btrim(COALESCE(p_name, '')), ''),
     p_payload_sha256, 'pending')
  ON CONFLICT (event_id) DO NOTHING;

  SELECT * INTO v_receipt
    FROM public.neon_auth_webhook_receipts
   WHERE event_id = p_event_id
   FOR UPDATE;

  IF v_receipt.auth_user_id <> p_neon_auth_user_id
     OR lower(v_receipt.email) <> lower(btrim(p_email))
     OR v_receipt.payload_sha256 <> p_payload_sha256 THEN
    RAISE EXCEPTION 'provider event id was replayed with different content' USING ERRCODE = '23505';
  END IF;

  IF v_receipt.status = 'processed' THEN
    RETURN QUERY SELECT 'processed'::text, 'already_processed'::text;
    RETURN;
  END IF;

  BEGIN
    SELECT link_state INTO v_link_state
      FROM public.pke_link_neon_auth_identity_from_webhook(
        p_neon_auth_user_id, lower(btrim(p_email)), p_name, p_event_id
      );

    UPDATE public.neon_auth_webhook_receipts
       SET status = 'processed',
           attempt_count = attempt_count + 1,
           last_attempt_at = now(),
           processed_at = now(),
           last_error_code = NULL
     WHERE event_id = p_event_id;

    RETURN QUERY SELECT 'processed'::text, COALESCE(v_link_state, 'processed');
  EXCEPTION WHEN OTHERS THEN
    UPDATE public.neon_auth_webhook_receipts
       SET status = 'pending',
           attempt_count = attempt_count + 1,
           last_attempt_at = now(),
           last_error_code = SQLSTATE
     WHERE event_id = p_event_id;

    RETURN QUERY SELECT 'pending'::text, 'pending_reconciliation'::text;
  END;
END;
$function$;

CREATE OR REPLACE FUNCTION public.pke_reconcile_neon_auth_user_created(
  p_limit integer DEFAULT 50
)
RETURNS TABLE (processed_count integer, pending_count integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_receipt public.neon_auth_webhook_receipts%ROWTYPE;
  v_processed integer := 0;
  v_limit integer := GREATEST(1, LEAST(COALESCE(p_limit, 50), 200));
BEGIN
  IF NOT public.pke_is_platform_admin() OR public.pke_current_user_id() IS NULL THEN
    RAISE EXCEPTION 'platform admin required' USING ERRCODE = '42501';
  END IF;

  FOR v_receipt IN
    SELECT * FROM public.neon_auth_webhook_receipts
     WHERE status = 'pending'
     ORDER BY received_at, event_id
     LIMIT v_limit
     FOR UPDATE SKIP LOCKED
  LOOP
    PERFORM * FROM public.pke_record_neon_auth_user_created(
      v_receipt.event_id, v_receipt.auth_user_id, v_receipt.email,
      v_receipt.name, v_receipt.payload_sha256
    );
  END LOOP;

  SELECT count(*)::integer INTO v_processed
    FROM public.neon_auth_webhook_receipts
   WHERE status = 'processed';
  RETURN QUERY
    SELECT v_processed,
           (SELECT count(*)::integer FROM public.neon_auth_webhook_receipts WHERE status = 'pending');
END;
$function$;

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
     AND au.role = 'admin'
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
          )
          AND EXISTS (
            SELECT 1 FROM public.neon_auth_webhook_receipts nr
             WHERE nr.auth_user_id = au.id
               AND lower(nr.email) = lower(au.email)
               AND nr.event_type = 'user.created'
          )
     );

  IF v_auth_count <> 1 THEN
    RAISE EXCEPTION 'exactly one verified Neon Auth Admin must match the pending PKE Admin' USING ERRCODE = 'P0002';
  END IF;

  SELECT au.id, lower(au.email)
    INTO v_auth_id, v_email
    FROM neon_auth."user" au
   WHERE au."emailVerified" IS TRUE
     AND COALESCE(au.banned, false) IS FALSE
     AND au.role = 'admin'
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
          )
          AND EXISTS (
            SELECT 1 FROM public.neon_auth_webhook_receipts nr
             WHERE nr.auth_user_id = au.id
               AND lower(nr.email) = lower(au.email)
               AND nr.event_type = 'user.created'
          )
     )
   LIMIT 1;

  SELECT * INTO v_pke_user
    FROM public.users
   WHERE lower(email) = v_email
     AND role::text = 'admin'
     AND is_active = false
     AND (neon_auth_user_id IS NULL OR neon_auth_user_id = v_auth_id)
   FOR UPDATE;

  GET DIAGNOSTICS v_pending_count = ROW_COUNT;
  IF v_pending_count <> 1 THEN
    RAISE EXCEPTION 'exactly one pending PKE Admin row is required' USING ERRCODE = 'P0002';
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
     v_pke_user.id, 'succeeded', NULL, now(), now());

  INSERT INTO public.audit_events
    (actor_user_id, actor_type, actor_role, action, target_type, target_id,
     reason, before_snapshot, after_snapshot, metadata, outcome)
  VALUES
    (v_pke_user.id, 'system', 'admin', 'user.first_admin_bootstrapped', 'user', v_pke_user.id,
     'One-time UAT bootstrap using a verified Neon Auth Admin identity',
     jsonb_build_object('is_active', false, 'neon_auth_user_id', v_pke_user.neon_auth_user_id),
     jsonb_build_object('is_active', true, 'neon_auth_user_id', v_auth_id),
     jsonb_build_object('source', 'neon_auth_verified_admin', 'email', v_email),
     'success');

  RETURN QUERY SELECT v_pke_user.id, v_email, 'bootstrapped'::text;
END;
$function$;

REVOKE ALL ON FUNCTION public.pke_link_neon_auth_identity_from_webhook(uuid, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pke_record_neon_auth_user_created(text, uuid, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pke_reconcile_neon_auth_user_created(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pke_bootstrap_first_neon_auth_admin() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.pke_link_neon_auth_identity_from_webhook(uuid, text, text, text) TO app_runtime_secure;
GRANT EXECUTE ON FUNCTION public.pke_record_neon_auth_user_created(text, uuid, text, text, text) TO app_runtime_secure;
GRANT EXECUTE ON FUNCTION public.pke_reconcile_neon_auth_user_created(integer) TO app_runtime_secure;
GRANT EXECUTE ON FUNCTION public.pke_bootstrap_first_neon_auth_admin() TO app_runtime_secure;

COMMIT;
