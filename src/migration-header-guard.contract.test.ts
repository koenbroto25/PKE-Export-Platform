import { describe, expect, it } from "vitest";
import { isMigrationRestricted, listRestrictedMigrations, guardProductionApply } from "../scripts/migration-header-guard.mjs";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";

const migrationsDir = path.resolve("migrations");

describe("Migration header guard (DB-C5 defense-in-depth)", () => {
  it("detects owner-gated migration headers", () => {
    const restrictedFiles = ["133_pm_appointment_role_guard.sql"];
    for (const file of restrictedFiles) {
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

  it("listRestrictedMigrations returns all restricted files in the migrations directory", () => {
    const restricted = listRestrictedMigrations(migrationsDir);
    // Staged-only and owner-gated migration headers must all be detected
    const restrictedNumbers = restricted.map((r) => parseInt(r.file.substring(0, 3), 10));
    for (const n of [133]) {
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

  it("guardProductionApply does not throw for a non-Production validation target", () => {
    expect(() => guardProductionApply(migrationsDir, "validation")).not.toThrow();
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
