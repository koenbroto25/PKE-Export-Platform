-- Review-only candidate. NOT a numbered migration and NOT approved for execution.
-- Target for a future separately approved change: canonical Production only after
-- exact source/checksum review, middleware compatibility testing, and owner approval.
-- Expected signatures were read from the live catalog on 2026-12-15.

REVOKE EXECUTE ON FUNCTION public.set_rls_context(uuid) FROM PUBLIC, authenticated;
REVOKE EXECUTE ON FUNCTION public.clear_rls_context() FROM PUBLIC, authenticated;

GRANT EXECUTE ON FUNCTION public.set_rls_context(uuid) TO app_runtime_secure;
GRANT EXECUTE ON FUNCTION public.clear_rls_context() TO app_runtime_secure;

DO $verification$
BEGIN
  IF NOT has_function_privilege('app_runtime_secure', 'public.set_rls_context(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'app_runtime_secure must retain EXECUTE on set_rls_context(uuid)';
  END IF;
  IF NOT has_function_privilege('app_runtime_secure', 'public.clear_rls_context()', 'EXECUTE') THEN
    RAISE EXCEPTION 'app_runtime_secure must retain EXECUTE on clear_rls_context()';
  END IF;
  IF has_function_privilege('public', 'public.set_rls_context(uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.set_rls_context(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Unexpected EXECUTE privilege remains on set_rls_context(uuid)';
  END IF;
  IF has_function_privilege('public', 'public.clear_rls_context()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.clear_rls_context()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Unexpected EXECUTE privilege remains on clear_rls_context()';
  END IF;
END
$verification$;
