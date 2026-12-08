-- Migration 135: isolated UAT signed Neon Auth webhook receiver through
-- Neon Function + restricted Data API RPC. This keeps Vercel Preview SSO on.
-- The shared receiver key is provisioned out-of-band as a SHA-256 hash and
-- stored only in the private schema; never commit the plaintext key.

BEGIN;

CREATE SCHEMA IF NOT EXISTS pke_private;

CREATE TABLE IF NOT EXISTS pke_private.neon_auth_webhook_config (
  singleton_id smallint PRIMARY KEY DEFAULT 1 CHECK (singleton_id = 1),
  secret_sha256 text NOT NULL CHECK (secret_sha256 ~ '^[0-9a-f]{64}$'),
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON SCHEMA pke_private FROM PUBLIC;
REVOKE ALL ON SCHEMA pke_private FROM anonymous;
REVOKE ALL ON SCHEMA pke_private FROM authenticated;
REVOKE ALL ON TABLE pke_private.neon_auth_webhook_config FROM PUBLIC;
REVOKE ALL ON TABLE pke_private.neon_auth_webhook_config FROM anonymous;
REVOKE ALL ON TABLE pke_private.neon_auth_webhook_config FROM authenticated;
REVOKE ALL ON TABLE pke_private.neon_auth_webhook_config FROM app_runtime_secure;

CREATE OR REPLACE FUNCTION public.pke_auth_webhook_dispatch(
  p_event_type text,
  p_event_id text,
  p_auth_user_id uuid,
  p_email text,
  p_name text,
  p_payload_sha256 text,
  p_shared_secret text
)
RETURNS TABLE (
  allowed boolean,
  receipt_state text,
  link_state text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pke_private'
AS $function$
DECLARE
  v_secret_hash text;
  v_email text := lower(btrim(COALESCE(p_email, '')));
  v_allowed boolean;
  v_receipt_state text;
  v_link_state text;
BEGIN
  IF p_shared_secret IS NULL
     OR length(p_shared_secret) < 32
     OR length(p_shared_secret) > 256 THEN
    RAISE EXCEPTION 'invalid webhook receiver credential' USING ERRCODE = '42501';
  END IF;

  SELECT c.secret_sha256
    INTO v_secret_hash
    FROM pke_private.neon_auth_webhook_config c
   WHERE c.singleton_id = 1
     AND c.enabled IS TRUE;

  IF v_secret_hash IS NULL
     OR encode(digest(convert_to(p_shared_secret, 'UTF8'), 'sha256'), 'hex') <> v_secret_hash THEN
    RAISE EXCEPTION 'invalid webhook receiver credential' USING ERRCODE = '42501';
  END IF;

  IF p_event_id IS NULL
     OR length(p_event_id) NOT BETWEEN 1 AND 128
     OR p_event_id !~ '^[A-Za-z0-9][A-Za-z0-9._:-]*$'
     OR v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
    RAISE EXCEPTION 'invalid provider event identity' USING ERRCODE = '22023';
  END IF;

  IF p_event_type = 'user.before_create' THEN
    SELECT public.pke_is_preprovisioned_email(v_email)
      INTO v_allowed;
    RETURN QUERY SELECT COALESCE(v_allowed, false), NULL::text, NULL::text;
    RETURN;
  END IF;

  IF p_event_type = 'user.created' THEN
    IF p_auth_user_id IS NULL
       OR p_payload_sha256 IS NULL
       OR p_payload_sha256 !~ '^[0-9a-f]{64}$' THEN
      RAISE EXCEPTION 'invalid provider user.created payload' USING ERRCODE = '22023';
    END IF;

    SELECT r.receipt_state, r.link_state
      INTO v_receipt_state, v_link_state
      FROM public.pke_record_neon_auth_user_created(
        p_event_id,
        p_auth_user_id,
        v_email,
        p_name,
        p_payload_sha256
      ) AS r;

    RETURN QUERY SELECT true, COALESCE(v_receipt_state, 'pending'), COALESCE(v_link_state, 'pending_reconciliation');
    RETURN;
  END IF;

  RAISE EXCEPTION 'unsupported Neon Auth webhook event' USING ERRCODE = '22023';
END;
$function$;

REVOKE ALL ON FUNCTION public.pke_auth_webhook_dispatch(text, text, uuid, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pke_auth_webhook_dispatch(text, text, uuid, text, text, text, text) FROM authenticated;
GRANT USAGE ON SCHEMA public TO anonymous;
GRANT EXECUTE ON FUNCTION public.pke_auth_webhook_dispatch(text, text, uuid, text, text, text, text) TO anonymous;

COMMIT;
