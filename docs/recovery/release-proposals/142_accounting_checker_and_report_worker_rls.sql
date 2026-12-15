-- PKE Production release proposal 142
-- Title: explicit Accounting Checker role and requester-scoped report worker RLS
-- STATUS: PREPARED FOR OWNER REVIEW ONLY. DO NOT APPLY WITHOUT APPROVAL.
-- Target: existing Production branch only after release review; no new Neon branch.
-- This file is intentionally under docs/recovery/release-proposals, not migrations/.

-- PRE-FLIGHT (READ ONLY)
-- SELECT current_database(), current_user;
-- SELECT role_code, canonical_role_code FROM public.pke_project_role_policy
--  WHERE role_code IN ('accounting','accounting_checker');
-- SELECT code, is_active FROM public.permissions WHERE code='accounting.post';
-- SELECT * FROM public.pke_project_role_permission_allowlist
--  WHERE role_code='accounting_checker';
-- SELECT relrowsecurity FROM pg_class WHERE oid='public.report_runs'::regclass;
-- SELECT policyname,cmd FROM pg_policies
--  WHERE schemaname='public' AND tablename='report_runs'
--    AND policyname='pke_report_runs_process_own';
-- SELECT has_table_privilege('app_runtime_secure','public.report_runs','UPDATE');

BEGIN;

-- Journal checker authority is separate from the Accountant maker role.
INSERT INTO public.permissions (name, code, description, is_active)
VALUES (
  'Post Journal Entries',
  'accounting.post',
  'Post a balanced draft journal created by a different authorized user; no create/edit/delete/reversal authority.',
  true
)
ON CONFLICT (code) DO UPDATE
SET name=EXCLUDED.name, description=EXCLUDED.description, is_active=true;

INSERT INTO public.pke_project_role_policy (role_code, canonical_role_code, template_version)
VALUES ('accounting_checker', 'accounting_checker', 1)
ON CONFLICT (role_code) DO UPDATE
SET canonical_role_code=EXCLUDED.canonical_role_code,
    template_version=EXCLUDED.template_version;

INSERT INTO public.pke_project_role_permission_allowlist (role_code, permission_code)
VALUES
  ('accounting_checker', 'project.view'),
  ('accounting_checker', 'accounting.view'),
  ('accounting_checker', 'accounting.post')
ON CONFLICT (role_code, permission_code) DO NOTHING;

-- A report creator may advance only their own queued/failed report run.
-- The application separately enforces the allowed state transitions and artifact checksum.
DO $policy$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
     WHERE schemaname='public'
       AND tablename='report_runs'
       AND policyname='pke_report_runs_process_own'
  ) THEN
    CREATE POLICY pke_report_runs_process_own
      ON public.report_runs
      FOR UPDATE
      TO app_runtime_secure
      USING (
        project_id IS NOT NULL
        AND requested_by = public.pke_current_user_id()
        AND public.pke_has_project_permission(project_id, 'reports.create')
      )
      WITH CHECK (
        project_id IS NOT NULL
        AND requested_by = public.pke_current_user_id()
        AND public.pke_has_project_permission(project_id, 'reports.create')
      );
  END IF;
END
$policy$;

COMMIT;

-- POST-FLIGHT (READ ONLY)
-- SELECT code, is_active FROM public.permissions WHERE code='accounting.post';
-- SELECT role_code, canonical_role_code, template_version
--   FROM public.pke_project_role_policy WHERE role_code='accounting_checker';
-- SELECT role_code, permission_code
--   FROM public.pke_project_role_permission_allowlist
--  WHERE role_code='accounting_checker' ORDER BY permission_code;
-- SELECT policyname,cmd,qual,with_check FROM pg_policies
--  WHERE schemaname='public' AND tablename='report_runs'
--    AND policyname='pke_report_runs_process_own';
-- Verify the normal Accountant role does NOT receive accounting.post by default.
-- Verify the app runtime role still has no superuser/BYPASSRLS privileges.

-- ROLLBACK (only if this exact proposal was applied and rollback is separately approved):
-- BEGIN;
-- DROP POLICY IF EXISTS pke_report_runs_process_own ON public.report_runs;
-- DELETE FROM public.pke_project_role_permission_allowlist WHERE role_code='accounting_checker';
-- DELETE FROM public.pke_project_role_policy WHERE role_code='accounting_checker';
-- DELETE FROM public.permissions WHERE code='accounting.post';
-- COMMIT;
