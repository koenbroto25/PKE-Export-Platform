-- Migration 136: restrict the Neon Auth webhook dispatch RPC to the
-- Neon Function's branch-local database owner connection.
-- No public/anonymous Data API RPC is exposed for Auth identity linking.

BEGIN;

DROP FUNCTION IF EXISTS public.pke_auth_webhook_dispatch(
  text, text, uuid, text, text, text, text
);

CREATE OR REPLACE FUNCTION public.pke_auth_webhook_dispatch(
  p_event_type text,
  p_event_id text,
  p_auth_user_id uuid,
  p_email text,
  p_name text,
  p_payload_sha256 text
)
RETURNS TABLE (
  allowed boolean,
  receipt_state text,
  link_state text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_email text := lower(btrim(COALESCE(p_email, '')));
  v_allowed boolean;
  v_receipt_state text;
  v_link_state text;
BEGIN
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

REVOKE ALL ON FUNCTION public.pke_auth_webhook_dispatch(text, text, uuid, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pke_auth_webhook_dispatch(text, text, uuid, text, text, text) FROM anonymous;
REVOKE ALL ON FUNCTION public.pke_auth_webhook_dispatch(text, text, uuid, text, text, text) FROM authenticated;
REVOKE ALL ON FUNCTION public.pke_auth_webhook_dispatch(text, text, uuid, text, text, text) FROM app_runtime_secure;
GRANT EXECUTE ON FUNCTION public.pke_auth_webhook_dispatch(text, text, uuid, text, text, text) TO neondb_owner;

COMMIT;
