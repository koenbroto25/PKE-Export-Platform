import { describe, expect, it } from "vitest";
import { isMigrationRestricted, listRestrictedMigrations, guardProductionApply } from "../scripts/migration-header-guard.mjs";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";

const migrationsDir = path.resolve("migrations");

describe("Migration header guard (DB-C5 defense-in-depth)", () => {
  it("detects UAT-only migrations by header comment", () => {
    // Neon Auth UAT migrations are 146-147; historical PM Migration 133 retains its owner-gated header
    const uatFiles = [
      "133_pm_appointment_role_guard.sql",
      "146_neon_auth_provider_event_receipts.sql",
      "147_fix_neon_auth_receipt_function_ambiguity.sql",
      "134_fix_first_admin_bootstrap_audit_actor.sql",
      "137_preserve_first_admin_provisioning_approval_until_bootstrap.sql",
      "139_uat_pending_admin_email_lookup.sql",
      "140_uat_first_admin_uses_pke_role_authority.sql",
      "141_uat_bind_first_admin_bootstrap_to_neon_session.sql",
    ];
    for (const file of uatFiles) {
      const fullPath = path.join(migrationsDir, file);
      if (!fs.existsSync(fullPath)) continue;
      const result = isMigrationRestricted(fullPath);
      expect(result.restricted).toBe(true);
      expect(result.reason).toBeTruthy();
    }
  });

  it("does not flag Production-applied migrations as restricted", () => {
    // These migrations are confirmed Production-applied per the manifest
    const prodFiles = [
      "001_initial_schema.sql",
      "003_rls_policies.sql",
      "019_project_auth_rbac_export_ops.sql",
      "054_complete_project_permission_boundary.sql",
      "113_pm_appointment_first_project_creation.sql",
      "131_field_capture_operational_write_rls_alignment.sql",
      "132_pm_candidate_registry.sql",
    ];
    for (const file of prodFiles) {
      const fullPath = path.join(migrationsDir, file);
      if (!fs.existsSync(fullPath)) continue;
      const result = isMigrationRestricted(fullPath);
      expect(result.restricted).toBe(false);
    }
  });

  it("listRestrictedMigrations returns all UAT-only files in the migrations directory", () => {
    const restricted = listRestrictedMigrations(migrationsDir);
    // UAT-only and owner-gated migration headers must all be detected
    const restrictedNumbers = restricted.map((r) => parseInt(r.file.substring(0, 3), 10));
    for (const n of [133, 134, 137, 139, 140, 141, 146, 147]) {
      expect(restrictedNumbers).toContain(n);
    }
    // No Production migrations should be in the list
    for (const n of [1, 3, 19, 54, 113, 131]) {
      expect(restrictedNumbers).not.toContain(n);
    }
  });

  it("guardProductionApply throws when restricted migrations exist and target is Production", () => {
    expect(() => guardProductionApply(migrationsDir, "Production")).toThrow(/BLOCKED/);
    expect(() => guardProductionApply(migrationsDir, "production")).toThrow(/BLOCKED/);
    expect(() => guardProductionApply(migrationsDir, "neondb (Production)")).toThrow(/BLOCKED/);
  });

  it("guardProductionApply does not throw when target is not Production", () => {
    expect(() => guardProductionApply(migrationsDir, "UAT branch")).not.toThrow();
    expect(() => guardProductionApply(migrationsDir, "test")).not.toThrow();
  });

  it("guardProductionApply does not throw when directory has no restricted migrations", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pke-guard-"));
    try {
      // Create a non-restricted migration file
      fs.writeFileSync(
        path.join(tmpDir, "001_test.sql"),
        "-- Migration 001: test\nCREATE TABLE test (id serial);\n"
      );
      expect(() => guardProductionApply(tmpDir, "Production")).not.toThrow();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("handles non-existent files gracefully", () => {
    const result = isMigrationRestricted("/nonexistent/file.sql");
    expect(result.restricted).toBe(false);
    expect(result.reason).toBeNull();
  });
});
