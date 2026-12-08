import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const migration = readFileSync(join(process.cwd(), "migrations/130_truck_trip_driver_assignment_rls.sql"), "utf8");
const runner = readFileSync(join(process.cwd(), "scripts/test-db/apply-acceptance-migration-130.mjs"), "utf8");
const workflow = readFileSync(join(process.cwd(), ".github/workflows/pke-acceptance-database.yml"), "utf8");
const api = readFileSync(join(process.cwd(), "src/index.ts"), "utf8");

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
  it("allows assigned Drivers to read only their own trips through the real API routes", () => {
    const listStart = api.indexOf('app.get("/api/v1/truck-trips"');
    const listEnd = api.indexOf('app.post("/api/v1/truck-trips"', listStart);
    const detailStart = api.indexOf('app.get("/api/v1/truck-trips/:id"');
    const detailEnd = api.indexOf('app.patch("/api/v1/truck-trips/:id"', detailStart);
    expect(listStart).toBeGreaterThanOrEqual(0);
    expect(detailStart).toBeGreaterThanOrEqual(0);
    expect(api.slice(listStart, listEnd)).toContain('requireAnyProjectPermissionInProject(req, res, projectId, ["logistics.view", "record_truck_trips"])');
    expect(api.slice(detailStart, detailEnd)).toContain('requireAnyProjectPermissionInProject(req, res, projectId, ["logistics.view", "record_truck_trips"])');
    expect(migration).toContain("driver_user_id=public.pke_current_user_id()");
  });

  it("allows scoped Driver tracking-event readback without granting project-wide logistics visibility", () => {
    const listStart = api.indexOf('app.get("/api/v1/tracking-events"');
    const listEnd = api.indexOf('app.post("/api/v1/tracking-events"', listStart);
    const tripStart = api.indexOf('app.get("/api/v1/tracking-events/trip/:tripId"');
    const tripEnd = api.indexOf('app.get("/api/v1/warehouse-receipts"', tripStart);
    expect(api.slice(listStart, listEnd)).toContain('requireAnyProjectPermissionInProject(req, res, projectId, ["logistics.view", "record_truck_trips", "verify_checkpoints"])');
    expect(api.slice(tripStart, tripEnd)).toContain('requireAnyProjectPermissionInProject(req, res, trips[0].project_id, ["logistics.view", "record_truck_trips", "verify_checkpoints"])');
    const helperStart = api.indexOf("async function requireAnyProjectPermissionInProject(");
    const helperEnd = api.indexOf("async function requireProjectDocumentPermission(", helperStart);
    const helper = api.slice(helperStart, helperEnd);
    expect(helper).toContain("pke_has_project_permission");
    expect(helper).toContain("pke_resolve_project_permission_context");
    expect(helper).toContain("set_config('app.current_permission_code'");
  });

});