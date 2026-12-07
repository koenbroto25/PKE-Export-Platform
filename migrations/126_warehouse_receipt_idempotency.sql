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
--
-- ROLLBACK (only with separate approval and only after proving no non-null keys exist):
-- BEGIN;
-- DROP INDEX IF EXISTS public.warehouse_receipts_project_idempotency_key_uq;
-- ALTER TABLE public.warehouse_receipts DROP CONSTRAINT IF EXISTS warehouse_receipts_idempotency_key_length;
-- ALTER TABLE public.warehouse_receipts DROP COLUMN IF EXISTS idempotency_key;
-- COMMIT;
