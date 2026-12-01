-- PKE Migration 119: align tracking-event event_type constraint with API supported events.
-- PREPARED ONLY; owner approval and read-only preflight required before application.
-- API accepts departure, checkpoint, arrival, weighbridge, receipt, exception.
-- Migration 004 originally limited the check constraint to the first three values.

BEGIN;

ALTER TABLE public.tracking_events
  DROP CONSTRAINT IF EXISTS tracking_events_event_type_check;

ALTER TABLE public.tracking_events
  ADD CONSTRAINT tracking_events_event_type_check
  CHECK (event_type IN ('departure','checkpoint','arrival','weighbridge','receipt','exception'))
  NOT VALID;

ALTER TABLE public.tracking_events
  VALIDATE CONSTRAINT tracking_events_event_type_check;

COMMIT;

-- PRE-APPLY READ-ONLY CHECKS:
-- SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
-- WHERE conrelid='public.tracking_events'::regclass AND contype='c'
--   AND conname='tracking_events_event_type_check';
-- SELECT event_type, count(*) FROM public.tracking_events GROUP BY event_type ORDER BY event_type;
-- Confirm the existing constraint name/definition and current rows before application.
-- No data changes.
--
-- POST-APPLY READ-ONLY CHECK:
-- SELECT conname, convalidated, pg_get_constraintdef(oid) FROM pg_constraint
-- WHERE conrelid='public.tracking_events'::regclass AND conname='tracking_events_event_type_check';
--
-- ROLLBACK (only if separately approved):
-- BEGIN;
-- ALTER TABLE public.tracking_events DROP CONSTRAINT IF EXISTS tracking_events_event_type_check;
-- ALTER TABLE public.tracking_events ADD CONSTRAINT tracking_events_event_type_check
--   CHECK (event_type IN ('departure','checkpoint','arrival'));
-- COMMIT;
