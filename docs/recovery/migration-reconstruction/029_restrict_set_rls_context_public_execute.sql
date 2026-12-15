-- PKE Production migration 029
-- Restrict the transaction-local RLS identity context setter to the backend runtime role.
-- The function remains SECURITY INVOKER; it does not elevate database privileges.
-- Apply only on PKE Production after verifying the target branch and database.

REVOKE EXECUTE ON FUNCTION public.set_rls_context(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_rls_context(uuid) TO app_runtime_secure;
