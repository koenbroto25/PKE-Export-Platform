-- PKE Migration 125: grant runtime read access to the canonical Project role permission allowlist.
-- The API role-template activation route performs an INSERT ... SELECT from this
-- non-sensitive configuration table. Runtime write access remains prohibited.

BEGIN;

GRANT SELECT ON public.pke_project_role_permission_allowlist TO app_runtime_secure;

DO $verify$
BEGIN
  IF NOT has_table_privilege('app_runtime_secure','public.pke_project_role_permission_allowlist','SELECT') THEN
    RAISE EXCEPTION 'Runtime role must be able to read the canonical Project role permission allowlist';
  END IF;
  IF has_table_privilege('app_runtime_secure','public.pke_project_role_permission_allowlist','INSERT')
     OR has_table_privilege('app_runtime_secure','public.pke_project_role_permission_allowlist','UPDATE')
     OR has_table_privilege('app_runtime_secure','public.pke_project_role_permission_allowlist','DELETE') THEN
    RAISE EXCEPTION 'Runtime role must remain read-only on the Project role permission allowlist';
  END IF;
END;
$verify$;

COMMIT;
