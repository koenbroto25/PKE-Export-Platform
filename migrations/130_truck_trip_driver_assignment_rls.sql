-- Migration 130: bind truck trips to an explicitly assigned Driver identity.
-- Additive and least-privilege: Drivers can SELECT only trips assigned to their active
-- Driver membership, while existing logistics.view visibility remains unchanged.
BEGIN;

ALTER TABLE public.truck_trips
  ADD COLUMN IF NOT EXISTS driver_user_id uuid REFERENCES public.users(id);

CREATE INDEX IF NOT EXISTS idx_truck_trips_project_driver
  ON public.truck_trips(project_id, driver_user_id)
  WHERE driver_user_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.pke_is_active_project_role_member(
  p_project_id uuid,
  p_user_id uuid,
  p_role_code text
) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog','public'
AS $function$
  SELECT EXISTS (
    SELECT 1
      FROM public.project_members pm
      JOIN public.project_role_assignments assignment
        ON assignment.project_member_id=pm.id
       AND assignment.project_id=pm.project_id
       AND assignment.user_id=pm.user_id
      JOIN public.project_roles role
        ON role.id=assignment.project_role_id
       AND role.project_id=assignment.project_id
       AND role.is_active=true
      JOIN public.users u ON u.id=pm.user_id AND u.is_active=true
      JOIN public.projects project ON project.id=pm.project_id AND project.is_active=true
     WHERE pm.project_id=p_project_id
       AND pm.user_id=p_user_id
       AND role.role_code=p_role_code
       AND pm.is_active=true
       AND pm.deactivated_at IS NULL
       AND (pm.expires_at IS NULL OR pm.expires_at>now())
       AND assignment.is_active=true
       AND assignment.revoked_at IS NULL
       AND (assignment.expires_at IS NULL OR assignment.expires_at>now())
  )
$function$;

REVOKE ALL ON FUNCTION public.pke_is_active_project_role_member(uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pke_is_active_project_role_member(uuid,uuid,text) TO app_runtime_secure;

CREATE OR REPLACE FUNCTION public.pke_guard_truck_trip_driver_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog','public'
AS $function$
BEGIN
  IF NEW.driver_user_id IS NOT NULL
     AND NOT public.pke_is_active_project_role_member(NEW.project_id, NEW.driver_user_id, 'driver') THEN
    RAISE EXCEPTION 'Truck trip driver must have an active Driver role assignment in the same Project.'
      USING ERRCODE='23514', CONSTRAINT='truck_trips_driver_assignment_guard';
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.pke_guard_truck_trip_driver_assignment() FROM PUBLIC;
DROP TRIGGER IF EXISTS pke_truck_trip_driver_assignment_guard ON public.truck_trips;
CREATE TRIGGER pke_truck_trip_driver_assignment_guard
  BEFORE INSERT OR UPDATE OF project_id,driver_user_id
  ON public.truck_trips
  FOR EACH ROW
  EXECUTE FUNCTION public.pke_guard_truck_trip_driver_assignment();

DROP POLICY IF EXISTS pke_truck_trips_driver_select ON public.truck_trips;
CREATE POLICY pke_truck_trips_driver_select
  ON public.truck_trips
  FOR SELECT
  TO app_runtime_secure
  USING (
    driver_user_id=public.pke_current_user_id()
    AND public.pke_has_project_permission(project_id,'record_truck_trips')
  );

COMMENT ON COLUMN public.truck_trips.driver_user_id IS
  'Authenticated Project Driver assigned to this trip; enables own-trip RLS without granting project-wide logistics visibility.';

COMMIT;
