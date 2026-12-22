-- PKE Migration 146: enable RLS on canonical Project Role policy tables.
-- Runtime may read the permission allowlist only; the canonical policy table remains inaccessible directly.
-- Existing SECURITY DEFINER trigger guards continue to read both tables as neondb_owner.
BEGIN;

DO $preflight$
DECLARE
  v_allowlist_owner text;
  v_policy_owner text;
  v_allowlist_select boolean;
  v_policy_select boolean;
  v_policy_insert boolean;
  v_policy_update boolean;
  v_policy_delete boolean;
  v_allowlist_insert boolean;
  v_allowlist_update boolean;
  v_allowlist_delete boolean;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_roles WHERE rolname = 'neondb_owner' AND rolbypassrls IS TRUE
  ) THEN
    RAISE EXCEPTION 'neondb_owner must retain BYPASSRLS for canonical Project Role SECURITY DEFINER guards';
  END IF;

  IF to_regclass('public.pke_project_role_permission_allowlist') IS NULL
     OR to_regclass('public.pke_project_role_policy') IS NULL THEN
    RAISE EXCEPTION 'Canonical Project Role policy tables are missing';
  END IF;

  SELECT pg_get_userbyid(c.relowner)
    INTO v_allowlist_owner
    FROM pg_class c
   WHERE c.oid = 'public.pke_project_role_permission_allowlist'::regclass;

  SELECT pg_get_userbyid(c.relowner)
    INTO v_policy_owner
    FROM pg_class c
   WHERE c.oid = 'public.pke_project_role_policy'::regclass;

  IF v_allowlist_owner <> 'neondb_owner' OR v_policy_owner <> 'neondb_owner' THEN
    RAISE EXCEPTION 'Canonical Project Role policy tables must remain owned by neondb_owner';
  END IF;

  IF to_regprocedure('public.pke_guard_project_role_code_policy()') IS NULL
     OR to_regprocedure('public.pke_guard_project_role_permission_allowlist()') IS NULL THEN
    RAISE EXCEPTION 'Canonical Project Role SECURITY DEFINER trigger guards are missing';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM pg_proc p
     WHERE p.oid IN (
       'public.pke_guard_project_role_code_policy()'::regprocedure,
       'public.pke_guard_project_role_permission_allowlist()'::regprocedure
     )
       AND (p.prosecdef IS DISTINCT FROM true
         OR pg_get_userbyid(p.proowner) <> 'neondb_owner')
  ) THEN
    RAISE EXCEPTION 'Canonical Project Role guards must remain SECURITY DEFINER owned by neondb_owner';
  END IF;

  v_allowlist_select := has_table_privilege('app_runtime_secure', 'public.pke_project_role_permission_allowlist', 'SELECT');
  v_policy_select := has_table_privilege('app_runtime_secure', 'public.pke_project_role_policy', 'SELECT');
  v_policy_insert := has_table_privilege('app_runtime_secure', 'public.pke_project_role_policy', 'INSERT');
  v_policy_update := has_table_privilege('app_runtime_secure', 'public.pke_project_role_policy', 'UPDATE');
  v_policy_delete := has_table_privilege('app_runtime_secure', 'public.pke_project_role_policy', 'DELETE');
  v_allowlist_insert := has_table_privilege('app_runtime_secure', 'public.pke_project_role_permission_allowlist', 'INSERT');
  v_allowlist_update := has_table_privilege('app_runtime_secure', 'public.pke_project_role_permission_allowlist', 'UPDATE');
  v_allowlist_delete := has_table_privilege('app_runtime_secure', 'public.pke_project_role_permission_allowlist', 'DELETE');

  IF v_allowlist_select IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'app_runtime_secure requires its existing SELECT grant on the canonical permission allowlist';
  END IF;

  IF v_policy_select OR v_policy_insert OR v_policy_update OR v_policy_delete
     OR v_allowlist_insert OR v_allowlist_update OR v_allowlist_delete THEN
    RAISE EXCEPTION 'app_runtime_secure must not have direct policy-table access or allowlist write privileges';
  END IF;
END;
$preflight$;

ALTER TABLE public.pke_project_role_permission_allowlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pke_project_role_policy ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS pke_project_role_permission_allowlist_runtime_select
  ON public.pke_project_role_permission_allowlist;

CREATE POLICY pke_project_role_permission_allowlist_runtime_select
  ON public.pke_project_role_permission_allowlist
  FOR SELECT
  TO app_runtime_secure
  USING (true);

-- Deliberately no runtime policy is created on pke_project_role_policy.
-- Runtime also receives no direct table grant on that canonical policy table.

DO $verify$
DECLARE
  v_allowlist_rls boolean;
  v_policy_rls boolean;
  v_policy_count integer;
BEGIN
  SELECT c.relrowsecurity INTO v_allowlist_rls
    FROM pg_class c
   WHERE c.oid = 'public.pke_project_role_permission_allowlist'::regclass;

  SELECT c.relrowsecurity INTO v_policy_rls
    FROM pg_class c
   WHERE c.oid = 'public.pke_project_role_policy'::regclass;

  IF v_allowlist_rls IS DISTINCT FROM true OR v_policy_rls IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'RLS must be enabled on both canonical Project Role policy tables';
  END IF;

  SELECT count(*) INTO v_policy_count
    FROM pg_policies
   WHERE schemaname = 'public'
     AND tablename = 'pke_project_role_policy'
     AND 'app_runtime_secure' = ANY(roles::text[]);

  IF v_policy_count <> 0 THEN
    RAISE EXCEPTION 'Canonical Project Role policy table must not expose a direct runtime RLS policy';
  END IF;

  IF NOT has_table_privilege('app_runtime_secure', 'public.pke_project_role_permission_allowlist', 'SELECT')
     OR has_table_privilege('app_runtime_secure', 'public.pke_project_role_permission_allowlist', 'INSERT')
     OR has_table_privilege('app_runtime_secure', 'public.pke_project_role_permission_allowlist', 'UPDATE')
     OR has_table_privilege('app_runtime_secure', 'public.pke_project_role_permission_allowlist', 'DELETE')
     OR has_table_privilege('app_runtime_secure', 'public.pke_project_role_policy', 'SELECT')
     OR has_table_privilege('app_runtime_secure', 'public.pke_project_role_policy', 'INSERT')
     OR has_table_privilege('app_runtime_secure', 'public.pke_project_role_policy', 'UPDATE')
     OR has_table_privilege('app_runtime_secure', 'public.pke_project_role_policy', 'DELETE') THEN
    RAISE EXCEPTION 'Canonical Project Role runtime privileges differ from the approved read-only boundary';
  END IF;
END;
$verify$;

COMMIT;
