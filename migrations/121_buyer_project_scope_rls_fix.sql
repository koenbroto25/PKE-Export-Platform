-- Migration 121: scope Buyer master visibility to the selected Project and Platform Admin.
-- Buyer negotiation before Project creation continues through pke_pm_buyer_catalog(),
-- which separately requires an active global PM appointment.
BEGIN;

DROP POLICY IF EXISTS buyers_project_visibility_manager_read
  ON public.buyers;

CREATE POLICY buyers_project_visibility_manager_read
  ON public.buyers
  FOR SELECT TO app_runtime_secure
  USING (
    is_active IS TRUE
    AND EXISTS (
      SELECT 1
      FROM public.contract_programs cp
      WHERE cp.project_id = NULLIF(current_setting('app.current_project_id', true), '')::uuid
        AND cp.buyer_id = buyers.id
        AND cp.is_active IS TRUE
        AND public.pke_has_project_permission(
          cp.project_id,
          'buyer.visibility.manage'
        )
    )
  );

CREATE POLICY buyers_platform_admin_read
  ON public.buyers
  FOR SELECT TO app_runtime_secure
  USING (public.pke_is_platform_admin());

COMMENT ON POLICY buyers_project_visibility_manager_read
  ON public.buyers
  IS 'PM Buyer master visibility is limited to the Buyer linked to the selected Project; pre-Project negotiation uses the appointment-gated pke_pm_buyer_catalog() function.';

COMMENT ON POLICY buyers_platform_admin_read
  ON public.buyers
  IS 'Platform Admin may read the canonical Buyer master for Control Center governance; mutations remain governed by dedicated workflows.';

DO $verify$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'buyers'
      AND policyname = 'buyers_project_visibility_manager_read'
      AND cmd = 'SELECT'
      AND qual ILIKE '%contract_programs%'
      AND qual ILIKE '%current_project_id%'
  ) THEN
    RAISE EXCEPTION 'Buyer selected-Project visibility policy verification failed';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'buyers'
      AND policyname = 'buyers_platform_admin_read'
      AND cmd = 'SELECT'
  ) THEN
    RAISE EXCEPTION 'Platform Admin Buyer read policy verification failed';
  END IF;
END;
$verify$;

COMMIT;
