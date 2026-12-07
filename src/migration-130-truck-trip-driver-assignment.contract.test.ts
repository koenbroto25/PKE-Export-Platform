import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const migration = readFileSync(join(process.cwd(), "migrations/130_truck_trip_driver_assignment_rls.sql"), "utf8");
const runner = readFileSync(join(process.cwd(), "scripts/test-db/apply-acceptance-migration-130.mjs"), "utf8");
const workflow = readFileSync(join(process.cwd(), ".github/workflows/pke-acceptance-database.yml"), "utf8");

describe("Migration 130 — assigned Driver trip visibility", () => {
  it("adds an explicit Driver identity and validates active Project role assignment", () => {
    expect(migration).toContain("ADD COLUMN IF NOT EXISTS driver_user_id uuid REFERENCES public.users(id)");
    expect(migration).toContain("pke_is_active_project_role_member");
    expect(migration).toContain("role.role_code=p_role_code");
    expect(migration).toContain("truck_trips_driver_assignment_guard");
  });

  it("limits Driver read access to their own assigned trip", () => {
    expect(migration).toContain("CREATE POLICY pke_truck_trips_driver_select");
    expect(migration).toContain("driver_user_id=public.pke_current_user_id()");
    expect(migration).toContain("pke_has_project_permission(project_id,'record_truck_trips')");
    expect(migration).not.toMatch(/GRANT\s+SELECT\s+ON\s+public\.truck_trips\s+TO\s+app_runtime_secure/i);
  });

  it("pins the migration to isolated acceptance only", () => {
    expect(runner).toContain("pke_acceptance");
    expect(runner).toContain("EXPECTED_SHA256");
    expect(runner).toContain("productionDatabaseChanged: false");
    expect(workflow).toContain("apply-acceptance-migration-130.mjs");
  });
});
