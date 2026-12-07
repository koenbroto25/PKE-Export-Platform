BEGIN;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_policies
     WHERE schemaname = 'public'
       AND tablename = 'tracking_events'
       AND policyname = 'pke_tracking_events_select_own'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY pke_tracking_events_select_own
        ON public.tracking_events
        FOR SELECT
        TO app_runtime_secure
        USING (
          (
            checker_id = public.pke_current_user_id()
            AND public.pke_has_truck_trip_permission(
              truck_trip_id,
              CASE event_type
                WHEN 'checkpoint' THEN 'verify_checkpoints'
                WHEN 'receipt' THEN 'warehouse.receipt.create'
                ELSE 'record_truck_trips'
              END
            )
          )
          OR public.pke_has_tracking_event_permission(id, 'logistics.view')
        )
    $policy$;
  END IF;
END
$migration$;

COMMENT ON POLICY pke_tracking_events_select_own ON public.tracking_events IS
  'Allows an authenticated creator to read only their own tracking events while they retain the event-type-specific Project permission; project-wide visibility remains governed by logistics.view.';

COMMIT;
