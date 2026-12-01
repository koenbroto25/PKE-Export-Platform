-- PKE Migration 118: align tracking-event INSERT RLS with the API permission contract.
-- PREPARED ONLY. Do not apply to Production or any Neon branch without separate owner approval
-- and the mandatory exact-SHA/preflight review.
-- Route permissions:
--   checkpoint -> verify_checkpoints
--   receipt    -> warehouse.receipt.create
--   other event types -> record_truck_trips
-- Prevent checker identity spoofing and preserve trip-derived Project scope.

BEGIN;

DROP POLICY IF EXISTS pke_tracking_events_insert ON public.tracking_events;

CREATE POLICY pke_tracking_events_insert
  ON public.tracking_events FOR INSERT TO app_runtime_secure
  WITH CHECK (
    checker_id = public.pke_current_user_id()
    AND public.pke_has_truck_trip_permission(
      truck_trip_id,
      CASE event_type
        WHEN 'checkpoint' THEN 'verify_checkpoints'
        WHEN 'receipt' THEN 'warehouse.receipt.create'
        ELSE 'record_truck_trips'
      END
    )
  );

COMMIT;

-- Read-only post-apply verification (only after a separately approved application):
-- SELECT p.policyname, p.cmd, p.with_check
-- FROM pg_policies p
-- WHERE p.schemaname='public' AND p.tablename='tracking_events'
--   AND p.policyname='pke_tracking_events_insert';
--
-- No data changes. Rollback (only after separately approved rollback):
-- BEGIN;
-- DROP POLICY IF EXISTS pke_tracking_events_insert ON public.tracking_events;
-- CREATE POLICY pke_tracking_events_insert
--   ON public.tracking_events FOR INSERT TO app_runtime_secure
--   WITH CHECK (public.pke_has_truck_trip_permission(truck_trip_id, 'logistics.create'));
-- COMMIT;
