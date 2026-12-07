import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const sql = readFileSync(join(root, "migrations/126_warehouse_receipt_idempotency.sql"), "utf8");
const manifest = JSON.parse(readFileSync(join(root, "migration_release_manifest_pke_warehouse_receipt_idempotency_126.json"), "utf8"));
const verifier = readFileSync(join(root, "scripts/verify-warehouse-receipt-idempotency-126-release-package.mjs"), "utf8");

describe("Migration 126 prepared warehouse receipt idempotency package", () => {
  it("records a prepared-only, unauthorized release state", () => {
    expect(manifest.production_application).toBe("not_authorized");
    expect(manifest.owner_approval.status).toBe("not_requested");
    expect(manifest.uat_application.status).toBe("applied_and_verified");
    expect(manifest.migrations[0]).toMatchObject({
      migration_number: 126,
      filename: "126_warehouse_receipt_idempotency.sql",
      status: "prepared",
      application_status: "not_applied",
      source_sha_verified: true
    });
  });

  it("pins the exact migration SHA-256", () => {
    expect(createHash("sha256").update(sql).digest("hex")).toBe(manifest.migrations[0].sha256);
    expect(verifier).toContain("Migration 126 SHA-256 mismatch");
  });

  it("adds nullable legacy-compatible idempotency and a project-scoped unique key", () => {
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS idempotency_key text");
    expect(sql).toContain("idempotency_key IS NULL");
    expect(sql).toContain("length(btrim(idempotency_key)) BETWEEN 8 AND 200");
    expect(sql).toContain("warehouse_receipts_project_idempotency_key_uq");
    expect(sql).toContain("ON public.warehouse_receipts (project_id, idempotency_key)");
    expect(sql).toContain("pke_warehouse_receipt_idempotency_guard");
    expect(sql).toContain("CREATE TRIGGER trg_pke_warehouse_receipt_idempotency");
    expect(sql).toContain("NEW.idempotency_key IS NULL");
    expect(sql).toContain("CREATE POLICY pke_warehouse_receipts_select_own");
    expect(sql).toContain("checker_id = public.pke_current_user_id()");
  });

  it("uses one transaction and contains no destructive table operations", () => {
    expect((sql.match(/^BEGIN;$/gm) || [])).toHaveLength(1);
    expect((sql.match(/^COMMIT;$/gm) || [])).toHaveLength(1);
    expect(sql).not.toMatch(/^\s*(DROP\s+TABLE|DROP\s+SCHEMA|TRUNCATE)\b/im);
  });

  it("requires owner approval and preflight before any database application", () => {
    expect(sql).toContain("PREPARED ONLY");
    expect(sql).toContain("PRE-APPLY READ-ONLY PREFLIGHT");
    expect(sql).toContain("ROLLBACK (only with separate approval");
    expect(manifest.production_schema_observation.status).toBe("idempotency_key_column_absent");
    expect(manifest.production_schema_observation.existing_row_count).toBe(1);
  });
});
