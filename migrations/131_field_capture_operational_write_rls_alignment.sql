-- Migration 131: align Field Capture INSERT RLS with operational write permissions.
-- The API already admits these Project-scoped operational permissions. Keep the
-- active assigned-work-item guard as the invariant for every accepted capture.
BEGIN;

DROP POLICY IF EXISTS project_field_capture_insert
  ON public.project_field_capture_submissions;

CREATE POLICY project_field_capture_insert
  ON public.project_field_capture_submissions
  FOR INSERT TO app_runtime_secure
  WITH CHECK (
    actor_user_id = public.pke_current_user_id()
    AND (
      public.pke_has_project_permission(project_id, 'project.tasks.update')
      OR public.pke_has_project_permission(project_id, 'logistics.update')
      OR public.pke_has_project_permission(project_id, 'operations.update')
      OR public.pke_has_project_permission(project_id, 'record_truck_trips')
      OR public.pke_has_project_permission(project_id, 'verify_checkpoints')
    )
    AND EXISTS (
      SELECT 1
        FROM public.project_work_items wi
       WHERE wi.id = project_field_capture_submissions.work_item_id
         AND wi.project_id = project_field_capture_submissions.project_id
         AND wi.assignee_user_id = project_field_capture_submissions.actor_user_id
         AND wi.status NOT IN ('resolved', 'closed', 'cancelled')
         AND public.pke_user_has_active_project_role(wi.project_id, wi.owner_role_code)
    )
  );

DO $verify$
DECLARE
  v_check text;
  v_permission text;
BEGIN
  SELECT with_check
    INTO v_check
    FROM pg_catalog.pg_policies
   WHERE schemaname = 'public'
     AND tablename = 'project_field_capture_submissions'
     AND policyname = 'project_field_capture_insert'
     AND cmd = 'INSERT'
     AND roles @> ARRAY['app_runtime_secure']::name[];

  IF v_check IS NULL THEN
    RAISE EXCEPTION 'Field Capture INSERT RLS policy is missing';
  END IF;

  FOREACH v_permission IN ARRAY ARRAY[
    'project.tasks.update',
    'logistics.update',
    'operations.update',
    'record_truck_trips',
    'verify_checkpoints'
  ] LOOP
    IF position(v_permission IN v_check) = 0 THEN
      RAISE EXCEPTION 'Field Capture INSERT RLS permission is missing: %', v_permission;
    END IF;
  END LOOP;

  IF position('pke_user_has_active_project_role' IN v_check) = 0
     OR position('assignee_user_id' IN v_check) = 0
     OR position('cancelled' IN v_check) = 0 THEN
    RAISE EXCEPTION 'Field Capture active assigned-work-item guard is incomplete';
  END IF;
END;
$verify$;

COMMIT;
