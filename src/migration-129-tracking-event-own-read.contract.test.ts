import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const migration = readFileSync(join(process.cwd(), "migrations/129_tracking_event_creator_read_policy.sql"), "utf8");

describe("Migration 129 — tracking event creator-only read access", () => {
  it("adds a narrowly scoped SELECT policy for the authenticated event creator", () => {
    expect(migration).toContain("CREATE POLICY pke_tracking_events_select_own");
    expect(migration).toContain("TO app_runtime_secure");
    expect(migration).toContain("checker_id = public.pke_current_user_id()");
    expect(migration).toContain("public.pke_has_truck_trip_permission");
    expect(migration).toContain("pke_has_tracking_event_permission");
    expect(migration).toContain("'logistics.view'");
    expect(migration).toContain("pke_tracking_events_select");
    expect(migration).not.toMatch(/\bGRANT\s+INSERT\b/i);
    expect(migration).not.toMatch(/\bGRANT\s+UPDATE\b/i);
    expect(migration).not.toMatch(/\bGRANT\s+DELETE\b/i);
  });

});
