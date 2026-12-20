-- PKE Migration 033 — FINAL CANDIDATE FOR OWNER APPROVAL
-- Target: Neon project lucky-glitter-99553107 / branch br-calm-glade-b3nrleet / neondb
-- Status: REVIEW ONLY — NOT APPLIED.
-- Baseline observed: migration_history latest id=32; migrations 001–032 remain immutable.
--
-- PURPOSE
-- 1) Add missing indexes supporting existing FK columns reviewed_by and returned_by.
-- 2) Enforce tenant/project consistency across selected operational and finance relationships
--    using composite foreign keys (project_id, referenced_id).
-- 3) Make report_runs default to queued and prevent completed reports without a nonblank
--    file_reference.
-- 4) Validate truck_trips GPS as either a complete optional tuple or a valid complete tuple.
--
-- RLS DESIGN
-- Existing RLS is already enabled on all affected tables. Existing policies are retained;
-- this migration creates, alters, or drops NO RLS policies and does not change FORCE RLS.
-- Current observed state: payment_instructions has FORCE RLS; warehouse_receipts,
-- truck_trips, report_runs, and the referenced parent tables have RLS enabled without FORCE.
-- app_runtime_secure is subject to the existing project-permission policies. Composite FKs
-- add database-level tenant consistency; they do not grant SELECT/INSERT/UPDATE/DELETE access.
-- Do not add broad policies or duplicate existing policy names as part of this migration.
--
-- RELATIONSHIP SCOPE
-- truck_trips(project_id, transport_leg_id) -> transport_legs(project_id, id)
-- warehouse_receipts(project_id, truck_trip_id) -> truck_trips(project_id, id)
-- warehouse_receipts(project_id, lot_id) -> inventory_lots(project_id, id)
-- payment_instructions(project_id, payment_obligation_id) -> payment_obligations(project_id, id)
-- payment_instructions(project_id, cash_advance_id) -> cash_advances(project_id, id)
-- report_runs(project_id, schedule_id) -> report_schedules(project_id, id)
-- Existing single-column FKs are intentionally retained. They continue to enforce referenced
-- row existence when an optional project_id is NULL (notably report_runs/report_schedules).
-- Existing ON DELETE behavior is unchanged. The new composite FKs add tenant matching only.
--
-- IMPORTANT APPLICATION CONTRACTS
-- * truck_trips.transport_leg_id is NOT NULL; vehicle column is vehicle_id; plate is license_plate.
-- * report_runs project_id and schedule_id are nullable; existing standalone FK remains.
-- * GPS tuple is optional as a whole. When supplied, all 3 values must be present, latitude
--   [-90,90], longitude [-180,180], accuracy > 0 and finite. Server-side validation remains required.
-- * A nonblank report file_reference is NOT proof that the object exists in private storage.
--   The report handler must verify upload/storage success before setting status='completed'.
-- * No payments table or payment-execution semantics are introduced.
--
-- PRE-FLIGHT (READ ONLY; run each statement separately immediately before approval/application)
-- A. Migration baseline:
-- SELECT id, filename, sha256, status FROM public.migration_history ORDER BY id DESC LIMIT 5;
-- Confirm latest applied migration remains 032 and 033 is not already recorded.
--
-- B. RLS state and policies (confirm RLS remains enabled and policies are the expected existing
--    project-scoped policies; do not proceed if policies changed unexpectedly):
-- SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity, p.polname, p.polcmd,
--        pg_get_expr(p.polqual,p.polrelid) AS using_expr,
--        pg_get_expr(p.polwithcheck,p.polrelid) AS with_check_expr,
--        ARRAY(SELECT rolname FROM pg_roles r WHERE r.oid=ANY(p.polroles)) AS roles
-- FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
-- LEFT JOIN pg_policy p ON p.polrelid=c.oid
-- WHERE n.nspname='public' AND c.relname IN
-- ('warehouse_receipts','payment_instructions','report_runs','truck_trips',
--  'transport_legs','inventory_lots','payment_obligations','cash_advances','report_schedules')
-- ORDER BY c.relname,p.polname;
--
-- C. Verify all relationship columns and current FK names/definitions still match this file:
-- SELECT conrelid::regclass AS child_table, conname, pg_get_constraintdef(oid)
-- FROM pg_constraint WHERE contype='f' AND conrelid::regclass::text IN
-- ('truck_trips','warehouse_receipts','payment_instructions','report_runs')
-- ORDER BY 1,2;
--
-- D. Verify all affected tables remain empty (observed empty in audit). If not empty, run the
--    cross-project mismatch query below and resolve any mismatches before applying:
-- SELECT 'transport_legs' AS table_name,count(*) FROM public.transport_legs
-- UNION ALL SELECT 'truck_trips',count(*) FROM public.truck_trips
-- UNION ALL SELECT 'inventory_lots',count(*) FROM public.inventory_lots
-- UNION ALL SELECT 'warehouse_receipts',count(*) FROM public.warehouse_receipts
-- UNION ALL SELECT 'payment_obligations',count(*) FROM public.payment_obligations
-- UNION ALL SELECT 'cash_advances',count(*) FROM public.cash_advances
-- UNION ALL SELECT 'payment_instructions',count(*) FROM public.payment_instructions
-- UNION ALL SELECT 'report_schedules',count(*) FROM public.report_schedules
-- UNION ALL SELECT 'report_runs',count(*) FROM public.report_runs;
--
-- SELECT 'truck_trips.transport_leg' AS relation,count(*) AS mismatches
-- FROM public.truck_trips c JOIN public.transport_legs p ON p.id=c.transport_leg_id
-- WHERE c.project_id IS DISTINCT FROM p.project_id
-- UNION ALL SELECT 'warehouse_receipts.truck_trip',count(*)
-- FROM public.warehouse_receipts c JOIN public.truck_trips p ON p.id=c.truck_trip_id
-- WHERE c.project_id IS DISTINCT FROM p.project_id
-- UNION ALL SELECT 'warehouse_receipts.inventory_lot',count(*)
-- FROM public.warehouse_receipts c JOIN public.inventory_lots p ON p.id=c.lot_id
-- WHERE c.project_id IS DISTINCT FROM p.project_id
-- UNION ALL SELECT 'payment_instructions.payment_obligation',count(*)
-- FROM public.payment_instructions c JOIN public.payment_obligations p ON p.id=c.payment_obligation_id
-- WHERE c.project_id IS DISTINCT FROM p.project_id
-- UNION ALL SELECT 'payment_instructions.cash_advance',count(*)
-- FROM public.payment_instructions c JOIN public.cash_advances p ON p.id=c.cash_advance_id
-- WHERE c.project_id IS DISTINCT FROM p.project_id
-- UNION ALL SELECT 'report_runs.report_schedule',count(*)
-- FROM public.report_runs c JOIN public.report_schedules p ON p.id=c.schedule_id
-- WHERE c.project_id IS DISTINCT FROM p.project_id;
-- Confirm every mismatch count is zero.
--
-- E. Verify candidate constraint/index names do not already exist and no equivalent composite
--    unique index has appeared since the audit:
-- SELECT conname FROM pg_constraint WHERE conname IN
-- ('truck_trips_project_transport_leg_scope_fkey',
--  'warehouse_receipts_project_trip_scope_fkey',
--  'warehouse_receipts_project_lot_scope_fkey',
--  'payment_instructions_project_obligation_scope_fkey',
--  'payment_instructions_project_cash_advance_scope_fkey',
--  'report_runs_project_schedule_scope_fkey');
-- SELECT indexname,indexdef FROM pg_indexes WHERE schemaname='public' AND indexname IN
-- ('uq_transport_legs_project_id_id','uq_truck_trips_project_id_id',
--  'uq_inventory_lots_project_id_id','uq_payment_obligations_project_id_id',
--  'uq_cash_advances_project_id_id','uq_report_schedules_project_id_id',
--  'idx_warehouse_receipts_reviewed_by','idx_payment_instructions_returned_by');
--
-- F. Validate report and GPS data before adding CHECK constraints:
-- SELECT count(*) AS completed_without_file_reference FROM public.report_runs
-- WHERE status='completed' AND NULLIF(btrim(file_reference),'') IS NULL;
-- SELECT count(*) AS invalid_gps_rows FROM public.truck_trips WHERE NOT (
--   (gps_latitude IS NULL AND gps_longitude IS NULL AND gps_accuracy IS NULL)
--   OR (gps_latitude IS NOT NULL AND gps_longitude IS NOT NULL AND gps_accuracy IS NOT NULL
--       AND gps_latitude BETWEEN -90 AND 90 AND gps_longitude BETWEEN -180 AND 180
--       AND gps_accuracy > 0
--       AND gps_accuracy NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric))
-- );
-- Both counts must be zero.
--
-- MIGRATION — execute only after exact-file/hash approval and successful pre-flight.
BEGIN;

-- Composite unique keys are required as FK targets to guarantee same-project references.
CREATE UNIQUE INDEX uq_transport_legs_project_id_id
  ON public.transport_legs (project_id, id);
CREATE UNIQUE INDEX uq_truck_trips_project_id_id
  ON public.truck_trips (project_id, id);
CREATE UNIQUE INDEX uq_inventory_lots_project_id_id
  ON public.inventory_lots (project_id, id);
CREATE UNIQUE INDEX uq_payment_obligations_project_id_id
  ON public.payment_obligations (project_id, id);
CREATE UNIQUE INDEX uq_cash_advances_project_id_id
  ON public.cash_advances (project_id, id);
CREATE UNIQUE INDEX uq_report_schedules_project_id_id
  ON public.report_schedules (project_id, id);

-- Missing indexes supporting existing user-reference FKs.
CREATE INDEX idx_warehouse_receipts_reviewed_by
  ON public.warehouse_receipts (reviewed_by);
CREATE INDEX idx_payment_instructions_returned_by
  ON public.payment_instructions (returned_by);

-- Project-scoped composite FKs. Existing single-column FKs are retained to preserve
-- independent referenced-row existence checks and existing delete behavior.
ALTER TABLE public.truck_trips
  ADD CONSTRAINT truck_trips_project_transport_leg_scope_fkey
  FOREIGN KEY (project_id, transport_leg_id)
  REFERENCES public.transport_legs (project_id, id)
  ON DELETE CASCADE NOT VALID;

ALTER TABLE public.warehouse_receipts
  ADD CONSTRAINT warehouse_receipts_project_trip_scope_fkey
  FOREIGN KEY (project_id, truck_trip_id)
  REFERENCES public.truck_trips (project_id, id)
  NOT VALID;

ALTER TABLE public.warehouse_receipts
  ADD CONSTRAINT warehouse_receipts_project_lot_scope_fkey
  FOREIGN KEY (project_id, lot_id)
  REFERENCES public.inventory_lots (project_id, id)
  NOT VALID;

ALTER TABLE public.payment_instructions
  ADD CONSTRAINT payment_instructions_project_obligation_scope_fkey
  FOREIGN KEY (project_id, payment_obligation_id)
  REFERENCES public.payment_obligations (project_id, id)
  NOT VALID;

ALTER TABLE public.payment_instructions
  ADD CONSTRAINT payment_instructions_project_cash_advance_scope_fkey
  FOREIGN KEY (project_id, cash_advance_id)
  REFERENCES public.cash_advances (project_id, id)
  NOT VALID;

ALTER TABLE public.report_runs
  ADD CONSTRAINT report_runs_project_schedule_scope_fkey
  FOREIGN KEY (project_id, schedule_id)
  REFERENCES public.report_schedules (project_id, id)
  NOT VALID;

-- Report lifecycle guard.
ALTER TABLE public.report_runs
  ALTER COLUMN status SET DEFAULT 'queued';

ALTER TABLE public.report_runs
  ADD CONSTRAINT report_runs_completed_requires_file_reference
  CHECK (status <> 'completed' OR NULLIF(btrim(file_reference), '') IS NOT NULL)
  NOT VALID;

-- GPS tuple guard. It validates tuple completeness and value ranges, not authenticity/location.
ALTER TABLE public.truck_trips
  ADD CONSTRAINT truck_trips_gps_tuple_valid
  CHECK (
    (gps_latitude IS NULL AND gps_longitude IS NULL AND gps_accuracy IS NULL)
    OR (
      gps_latitude IS NOT NULL
      AND gps_longitude IS NOT NULL
      AND gps_accuracy IS NOT NULL
      AND gps_latitude BETWEEN -90 AND 90
      AND gps_longitude BETWEEN -180 AND 180
      AND gps_accuracy > 0
      AND gps_accuracy NOT IN ('NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric)
    )
  ) NOT VALID;

-- Validate all newly introduced constraints before commit.
ALTER TABLE public.truck_trips
  VALIDATE CONSTRAINT truck_trips_project_transport_leg_scope_fkey;
ALTER TABLE public.warehouse_receipts
  VALIDATE CONSTRAINT warehouse_receipts_project_trip_scope_fkey;
ALTER TABLE public.warehouse_receipts
  VALIDATE CONSTRAINT warehouse_receipts_project_lot_scope_fkey;
ALTER TABLE public.payment_instructions
  VALIDATE CONSTRAINT payment_instructions_project_obligation_scope_fkey;
ALTER TABLE public.payment_instructions
  VALIDATE CONSTRAINT payment_instructions_project_cash_advance_scope_fkey;
ALTER TABLE public.report_runs
  VALIDATE CONSTRAINT report_runs_project_schedule_scope_fkey;
ALTER TABLE public.report_runs
  VALIDATE CONSTRAINT report_runs_completed_requires_file_reference;
ALTER TABLE public.truck_trips
  VALIDATE CONSTRAINT truck_trips_gps_tuple_valid;

COMMIT;

-- POST-APPLY VERIFICATION (READ ONLY; run separately):
-- 1) Confirm all six composite FKs exist and convalidated=true:
-- SELECT conrelid::regclass AS child_table,conname,convalidated,pg_get_constraintdef(oid)
-- FROM pg_constraint WHERE conname IN
-- ('truck_trips_project_transport_leg_scope_fkey',
--  'warehouse_receipts_project_trip_scope_fkey',
--  'warehouse_receipts_project_lot_scope_fkey',
--  'payment_instructions_project_obligation_scope_fkey',
--  'payment_instructions_project_cash_advance_scope_fkey',
--  'report_runs_project_schedule_scope_fkey',
--  'report_runs_completed_requires_file_reference','truck_trips_gps_tuple_valid')
-- ORDER BY 1,2;
-- 2) Confirm the eight indexes exist and are valid:
-- SELECT indexname,indexdef FROM pg_indexes WHERE schemaname='public' AND indexname IN
-- ('uq_transport_legs_project_id_id','uq_truck_trips_project_id_id',
--  'uq_inventory_lots_project_id_id','uq_payment_obligations_project_id_id',
--  'uq_cash_advances_project_id_id','uq_report_schedules_project_id_id',
--  'idx_warehouse_receipts_reviewed_by','idx_payment_instructions_returned_by')
-- ORDER BY indexname;
-- 3) Confirm RLS flags and policies are unchanged from pre-flight:
-- SELECT c.relname,c.relrowsecurity,c.relforcerowsecurity,p.polname,p.polcmd,
--        pg_get_expr(p.polqual,p.polrelid) AS using_expr,
--        pg_get_expr(p.polwithcheck,p.polrelid) AS with_check_expr
-- FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
-- LEFT JOIN pg_policy p ON p.polrelid=c.oid
-- WHERE n.nspname='public' AND c.relname IN
-- ('warehouse_receipts','payment_instructions','report_runs','truck_trips')
-- ORDER BY c.relname,p.polname;
-- 4) Confirm report_runs status default is 'queued' and no completed row lacks file_reference.
-- 5) Confirm migration runner records filename, this exact file SHA-256, and status='applied'.
--    Do not manually insert migration_history unless the repository migration runner requires it.
--
-- ROLLBACK (ONLY if this exact migration was applied and rollback is separately approved):
-- BEGIN;
-- ALTER TABLE public.truck_trips DROP CONSTRAINT IF EXISTS truck_trips_gps_tuple_valid;
-- ALTER TABLE public.report_runs DROP CONSTRAINT IF EXISTS report_runs_completed_requires_file_reference;
-- ALTER TABLE public.report_runs DROP CONSTRAINT IF EXISTS report_runs_project_schedule_scope_fkey;
-- ALTER TABLE public.payment_instructions DROP CONSTRAINT IF EXISTS payment_instructions_project_cash_advance_scope_fkey;
-- ALTER TABLE public.payment_instructions DROP CONSTRAINT IF EXISTS payment_instructions_project_obligation_scope_fkey;
-- ALTER TABLE public.warehouse_receipts DROP CONSTRAINT IF EXISTS warehouse_receipts_project_lot_scope_fkey;
-- ALTER TABLE public.warehouse_receipts DROP CONSTRAINT IF EXISTS warehouse_receipts_project_trip_scope_fkey;
-- ALTER TABLE public.truck_trips DROP CONSTRAINT IF EXISTS truck_trips_project_transport_leg_scope_fkey;
-- ALTER TABLE public.report_runs ALTER COLUMN status SET DEFAULT 'completed';
-- DROP INDEX IF EXISTS public.idx_payment_instructions_returned_by;
-- DROP INDEX IF EXISTS public.idx_warehouse_receipts_reviewed_by;
-- DROP INDEX IF EXISTS public.uq_report_schedules_project_id_id;
-- DROP INDEX IF EXISTS public.uq_cash_advances_project_id_id;
-- DROP INDEX IF EXISTS public.uq_payment_obligations_project_id_id;
-- DROP INDEX IF EXISTS public.uq_inventory_lots_project_id_id;
-- DROP INDEX IF EXISTS public.uq_truck_trips_project_id_id;
-- DROP INDEX IF EXISTS public.uq_transport_legs_project_id_id;
-- COMMIT;
-- Rollback removes new constraints/indexes and restores the old default. It does not alter rows.