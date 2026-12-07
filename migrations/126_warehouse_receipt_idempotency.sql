-- PKE Migration 126: add durable idempotency to warehouse receipt capture.
-- PREPARED ONLY. Do not apply to Production without exact owner approval,
-- source SHA-256 verification, duplicate preflight and a reviewed recovery plan.
-- Existing rows remain valid with NULL keys; new API writes require an 8-200 character key.

BEGIN;

ALTER TABLE public.warehouse_receipts
  ADD COLUMN IF NOT EXISTS idempotency_key text;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.warehouse_receipts'::regclass
      AND conname = 'warehouse_receipts_idempotency_key_length'
  ) THEN
    ALTER TABLE public.warehouse_receipts
      ADD CONSTRAINT warehouse_receipts_idempotency_key_length
      CHECK (
        idempotency_key IS NULL
        OR length(btrim(idempotency_key)) BETWEEN 8 AND 200
      ) NOT VALID;
  END IF;
END
$migration$;

ALTER TABLE public.warehouse_receipts
  VALIDATE CONSTRAINT warehouse_receipts_idempotency_key_length;

CREATE UNIQUE INDEX IF NOT EXISTS warehouse_receipts_project_idempotency_key_uq
  ON public.warehouse_receipts (project_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

DROP POLICY IF EXISTS pke_warehouse_receipts_select_own ON public.warehouse_receipts;
CREATE POLICY pke_warehouse_receipts_select_own
  ON public.warehouse_receipts
  FOR SELECT TO app_runtime_secure
  USING (checker_id = public.pke_current_user_id());

CREATE OR REPLACE FUNCTION public.pke_warehouse_receipt_idempotency_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO pg_catalog, public
AS $function$
BEGIN
  IF NEW.idempotency_key IS NULL
     OR length(btrim(NEW.idempotency_key)) NOT BETWEEN 8 AND 200 THEN
    RAISE EXCEPTION 'Warehouse receipt requires an idempotency key between 8 and 200 characters.'
      USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_pke_warehouse_receipt_idempotency ON public.warehouse_receipts;
CREATE TRIGGER trg_pke_warehouse_receipt_idempotency
  BEFORE INSERT ON public.warehouse_receipts
  FOR EACH ROW EXECUTE FUNCTION public.pke_warehouse_receipt_idempotency_guard();

COMMIT;

-- PRE-APPLY READ-ONLY PREFLIGHT:
-- SELECT count(*) AS existing_receipts FROM public.warehouse_receipts;
-- Confirm this column is absent or inspect its exact definition before applying.
-- If the column already exists, verify duplicate non-null keys:
-- SELECT project_id,idempotency_key,count(*) FROM public.warehouse_receipts
-- WHERE idempotency_key IS NOT NULL GROUP BY project_id,idempotency_key HAVING count(*)>1;
-- Confirm all current application writers are ready to provide stable idempotency keys.
--
-- POST-APPLY READ-ONLY VERIFICATION:
-- SELECT column_name,is_nullable FROM information_schema.columns
-- WHERE table_schema='public' AND table_name='warehouse_receipts' AND column_name='idempotency_key';
-- SELECT conname,convalidated,pg_get_constraintdef(oid) FROM pg_constraint
-- WHERE conrelid='public.warehouse_receipts'::regclass
-- AND conname='warehouse_receipts_idempotency_key_length';
-- SELECT indexname,indexdef FROM pg_indexes WHERE schemaname='public'
-- AND tablename='warehouse_receipts' AND indexname='warehouse_receipts_project_idempotency_key_uq';
-- SELECT policyname,qual FROM pg_policies WHERE schemaname='public' AND tablename='warehouse_receipts' AND policyname='pke_warehouse_receipts_select_own';
-- SELECT tgname,pg_get_triggerdef(oid) FROM pg_trigger
-- WHERE tgrelid='public.warehouse_receipts'::regclass AND tgname='trg_pke_warehouse_receipt_idempotency';
--
-- ROLLBACK (only with separate approval and after proving no non-null keys exist):
-- BEGIN;
-- DROP TRIGGER IF EXISTS trg_pke_warehouse_receipt_idempotency ON public.warehouse_receipts;
-- DROP POLICY IF EXISTS pke_warehouse_receipts_select_own ON public.warehouse_receipts;
-- DROP FUNCTION IF EXISTS public.pke_warehouse_receipt_idempotency_guard();
-- DROP INDEX IF EXISTS public.warehouse_receipts_project_idempotency_key_uq;
-- ALTER TABLE public.warehouse_receipts DROP CONSTRAINT IF EXISTS warehouse_receipts_idempotency_key_length;
-- ALTER TABLE public.warehouse_receipts DROP COLUMN IF EXISTS idempotency_key;
-- COMMIT;
