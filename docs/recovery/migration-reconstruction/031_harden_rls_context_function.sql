-- PKE Production migration 031
-- Harden the transaction-local identity setter without elevating its execution privileges.
-- Null identity is rejected to prevent ambiguous or stale context handling.

CREATE OR REPLACE FUNCTION public.set_rls_context(user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO pg_catalog
AS $function$
BEGIN
  IF user_id IS NULL THEN
    RAISE EXCEPTION 'RLS context user_id cannot be null'
      USING ERRCODE = '22004';
  END IF;

  PERFORM pg_catalog.set_config('app.current_user_id', user_id::text, true);
  PERFORM pg_catalog.set_config('app.current_role', 'user', true);
  PERFORM pg_catalog.set_config(
    'app.current_project_id',
    '00000000-0000-0000-0000-000000000000',
    true
  );
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.set_rls_context(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_rls_context(uuid) TO app_runtime_secure;
