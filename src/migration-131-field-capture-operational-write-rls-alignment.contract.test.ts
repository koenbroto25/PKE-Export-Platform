import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const migration = fs.readFileSync(path.join(root, "migrations/131_field_capture_operational_write_rls_alignment.sql"), "utf8");
const runner = fs.readFileSync(path.join(root, "scripts/test-db/apply-acceptance-migration-131.mjs"), "utf8");
const api = fs.readFileSync(path.join(root, "src/index.ts"), "utf8");
const EXPECTED_SHA256 = "7312c51c99c1054f50713eb098f05c0cdbbdb79bb8f56070a0d37293b004892d";

describe("Migration 131 Field Capture operational write RLS alignment", () => {
  it("keeps the INSERT RLS permission set aligned with the authenticated API gate", () => {
    const start = api.indexOf("async function requireFieldCaptureWritePermission");
    const end = api.indexOf("async function requireAssignedFieldCaptureWorkItem", start);
    const helper = api.slice(start, end);
    expect(start).toBeGreaterThanOrEqual(0);
    for (const permission of [
      "project.tasks.update",
      "logistics.update",
      "operations.update",
      "record_truck_trips",
      "verify_checkpoints",
    ]) {
      expect(helper).toContain(permission);
      expect(migration).toContain(permission);
    }
    expect(migration).toContain("actor_user_id = public.pke_current_user_id()");
    expect(migration).toContain("wi.assignee_user_id = project_field_capture_submissions.actor_user_id");
    expect(migration).toContain("public.pke_user_has_active_project_role(wi.project_id, wi.owner_role_code)");
    expect(migration).toContain("wi.status NOT IN ('resolved', 'closed', 'cancelled')");
  });

  it("pins the exact migration bytes and restricts the acceptance runner to pke_acceptance", () => {
    const actual = crypto.createHash("sha256").update(migration).digest("hex");
    expect(actual).toBe(EXPECTED_SHA256);
    expect(runner).toContain(EXPECTED_SHA256);
    expect(runner).toContain('!== "pke_acceptance"');
    expect(runner).toContain('!== "neondb_owner"');
    expect(runner).toContain("productionDatabaseChanged: false");
  });
});
