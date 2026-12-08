-- Migration 133: qualify the linker result column in the receipt function.
-- Fixes PL/pgSQL ambiguity between the OUT parameter and returned link_state column.

BEGIN;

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
    SELECT linker.link_state INTO v_link_state
      FROM public.pke_link_neon_auth_identity_from_webhook(
        p_neon_auth_user_id, lower(btrim(p_email)), p_name, p_event_id
      ) AS linker;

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

INSERT INTO public.migration_history (filename, sha256, status)
VALUES ('133_fix_neon_auth_receipt_function_ambiguity.sql', '__SHA256__', 'applied')
ON CONFLICT (filename) DO NOTHING;

COMMIT;
