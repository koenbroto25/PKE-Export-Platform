import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const api = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
const ownershipMigration = readFileSync(new URL("../migrations/113_pm_appointment_first_project_creation.sql", import.meta.url), "utf8");
const taskMigration = readFileSync(new URL("../migrations/049_project_work_item_task_engine.sql", import.meta.url), "utf8");

describe("Platform Admin Person 360 contract", () => {
  const start = api.indexOf('app.get("/api/v1/admin/users/:userId/profile"');
  const end = api.indexOf("// PM Candidate Registry:", start);
  const route = api.slice(start, end);

  it("exposes a read-only Platform Admin endpoint with UUID validation and no-store response", () => {
    expect(start).toBeGreaterThanOrEqual(0);
    expect(route).toContain("requireAuth, requireAdmin");
    expect(route).toContain("INVALID_USER_ID");
    expect(route).toContain("USER_NOT_FOUND");
    expect(route).toContain('res.set("Cache-Control","no-store")');
    expect(route).not.toContain("INSERT INTO");
    expect(route).not.toContain("UPDATE public.");
    expect(route).not.toContain("DELETE FROM");
  });

  it("returns the canonical global identity and project membership/role assignments", () => {
    expect(route).toContain("FROM public.users WHERE id=$1::uuid");
    expect(route).toContain("FROM public.project_members pm");
    expect(route).toContain("JOIN public.project_roles pr");
    expect(route).toContain("role_assignments");
  });

  it("includes global PM governance and current Project ownership using the canonical schema", () => {
    expect(route).toContain("FROM public.pm_appointments WHERE user_id=$1::uuid");
    expect(route).toContain("FROM public.pm_appointment_events e");
    expect(route).toContain("FROM public.project_pm_ownership_events e");
    expect(route).toContain("pmAppointmentEvents,ownershipEvents");
    expect(route).toContain("FROM public.project_pm_ownership o");
    expect(route).toContain("o.assigned_at");
    expect(ownershipMigration).toContain("assigned_at timestamptz NOT NULL DEFAULT now()");
    expect(ownershipMigration).toContain("updated_at timestamptz NOT NULL DEFAULT now()");
  });

  it("shows assigned work items without creating a second task model", () => {
    expect(route).toContain("FROM public.project_work_items wi");
    expect(route).toContain("WHERE wi.assignee_user_id=$1::uuid");
    expect(taskMigration).toContain("CREATE TABLE IF NOT EXISTS public.project_work_items");
    expect(route).toContain("assignedWorkItems");
  });
});
