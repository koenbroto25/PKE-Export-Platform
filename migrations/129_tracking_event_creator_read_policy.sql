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
        USING (checker_id = public.pke_current_user_id())
    $policy$;
  END IF;
END
$migration$;

COMMENT ON POLICY pke_tracking_events_select_own ON public.tracking_events IS
  'Allows an authenticated logistics/warehouse actor to read only tracking events they personally captured; project-wide visibility remains governed by pke_tracking_events_select.';

COMMIT;
