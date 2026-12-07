import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const root = process.cwd();
const manifestPath = path.join(root, "migration_release_manifest_pke_warehouse_receipt_idempotency_126.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const migration = manifest.migrations?.[0];
const sqlPath = path.join(root, "migrations", migration?.filename || "");
const fail = (message) => { console.error("BLOCKED: " + message); process.exit(1); };

if (manifest.production_application !== "not_authorized" ||
    manifest.owner_approval?.status !== "not_requested" ||
    manifest.uat_application?.status !== "applied_and_verified" ||
    manifest.uat_application?.database !== "pke_acceptance" ||
    manifest.uat_application?.sha256_verified !== true) {
  fail("Migration 126 must remain unapplied to Production and verified only in isolated pke_acceptance.");
}
if (manifest.migrations?.length !== 1 ||
    migration?.migration_number !== 126 ||
    migration?.status !== "prepared" ||
    migration?.application_status !== "not_applied" ||
    migration?.source_sha_verified !== true) {
  fail("Prepared migration manifest state is invalid.");
}
if (manifest.production_schema_observation?.status !== "idempotency_key_column_absent" ||
    manifest.production_schema_observation?.migration_history_recorded !== false ||
    manifest.production_schema_observation?.owner_approval_status !== "not_requested") {
  fail("Production schema observation or authorization state is invalid.");
}
if (!fs.existsSync(sqlPath)) fail("Migration 126 SQL is missing.");
const sql = fs.readFileSync(sqlPath, "utf8");
if (crypto.createHash("sha256").update(sql).digest("hex") !== migration.sha256) {
  fail("Migration 126 SHA-256 mismatch.");
}
if ((sql.match(/^BEGIN;$/gim) || []).length !== 1 ||
    (sql.match(/^COMMIT;$/gim) || []).length !== 1) {
  fail("Migration transaction boundary is invalid.");
}
if (/^\s*(DROP\s+TABLE|DROP\s+SCHEMA|TRUNCATE)\b/im.test(sql)) {
  fail("Destructive DDL is not allowed in Migration 126.");
}
for (const required of [
  "ADD COLUMN IF NOT EXISTS idempotency_key text",
  "warehouse_receipts_idempotency_key_length",
  "warehouse_receipts_project_idempotency_key_uq",
  "WHERE idempotency_key IS NOT NULL",
  "VALIDATE CONSTRAINT",
  "CREATE POLICY pke_warehouse_receipts_select_own",
  "checker_id = public.pke_current_user_id()",
  "pke_warehouse_receipt_idempotency_guard",
  "CREATE TRIGGER trg_pke_warehouse_receipt_idempotency"
]) {
  if (!sql.includes(required)) fail("Migration 126 is missing required clause: " + required);
}
console.log("PASS: Migration 126 checksum, project-scoped uniqueness and prepared-only guard verified.");
