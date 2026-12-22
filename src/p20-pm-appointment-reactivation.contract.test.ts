import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

const read=(path:string)=>readFileSync(join(process.cwd(),path),"utf8");
const migration=read("migrations/114_pm_appointment_reactivation_restores_owned_project_assignments.sql");
const manifest=JSON.parse(read("migration_release_manifest_p20_pm_appointment_reactivation_114.json"));
const api=read("src/index.ts");

describe("P20 PM appointment reactivation assignment restoration",()=>{
  it("normalizes only recorded appointment-driven PM assignment revocations",()=>{
    expect(migration).toContain("PM appointment '||e.event_code||': '||e.reason");
    expect(migration).toContain("e.event_code IN ('suspended','revoked')");
    expect(migration).toContain("a.revoke_reason=e.reason");
    expect(migration).toContain("Revoked assignment rows are immutable; create a fresh active assignment and retain the old row as history.");
  });
  it("returns on same-state appointment status requests",()=>{
    expect(migration).toContain("IF v_old.status=p_status THEN RETURN v_old; END IF;");
  });
  it("restores assignments only for current PM ownership and active members",()=>{
    expect(migration).toContain("o.pm_user_id=v_old.user_id");
    expect(migration).toContain("m.is_active=true AND m.deactivated_at IS NULL");
    expect(migration).toContain("INSERT INTO public.project_role_assignments(project_id,project_member_id,user_id,project_role_id,is_active,assigned_at,assigned_by,expires_at)");
    expect(migration).toContain("a.revoke_reason='PM appointment '||e.event_code||': '||e.reason OR a.revoke_reason=e.reason");
    expect(migration).toContain("NOT EXISTS(");
    expect(migration).toContain("SELECT 1 FROM public.project_role_assignments other");
  });
  it("does not restore if a competing active PM assignment exists",()=>{
    expect(migration).toContain("other.is_active=true AND other.revoked_at IS NULL");
    expect(migration).toContain("other.expires_at>now()");
  });
  it("records restoration in audit and appointment history",()=>{
    expect(migration).toContain("project.pm.assignments.restored");
    expect(migration).toContain("restoredAssignments");
    expect(migration).toContain("event_code IN ('suspended','revoked')");
    expect(migration).toContain("v_event:=CASE WHEN p_status='active'");
  });
  it("pins migration SHA and keeps production unauthorized",()=>{
    expect(manifest.production_application).toBe("not_authorized");
    expect(manifest.owner_approval.status).toBe("approved");
    expect(manifest.migrations[0].status).toBe("prepared");
    expect(manifest.uat_application.status).toBe("applied");
    expect(manifest.uat_application.branch_id).toBe("br-winter-butterfly-b3tnsao9");
    expect(manifest.uat_application.ledger_id).toBe(114);
    expect(createHash("sha256").update(migration).digest("hex")).toBe(manifest.migrations[0].sha256);
  });
  it("is transaction-wrapped and has no destructive table/schema operation",()=>{
    expect((migration.match(/^BEGIN;$/gm)||[]).length).toBe(1);
    expect((migration.match(/^COMMIT;$/gm)||[]).length).toBe(1);
    expect(migration).not.toMatch(/^\s*(DROP TABLE|DROP SCHEMA|TRUNCATE)\b/im);
  });
  it("blocks PM appointment reactivation unless the account is active and linked to Neon Auth", () => {
    const start = api.indexOf('app.patch("/api/v1/admin/pm-appointments/:appointmentId"');
    const end = api.indexOf('app.post("/api/v1/admin/projects/:projectId/pm-transfer"', start);
    const route = api.slice(start, end);
    const identityCheck = route.indexOf("SELECT u.is_active, u.neon_auth_user_id");
    const statusFunction = route.indexOf("pke_admin_set_pm_appointment_status");
    expect(start).toBeGreaterThanOrEqual(0);
    expect(identityCheck).toBeGreaterThanOrEqual(0);
    expect(identityCheck).toBeLessThan(statusFunction);
    expect(route).toContain("FOR UPDATE OF u");
    expect(route).toContain('code: "PM_USER_NOT_READY"');
  });

  it("blocks PM transfer to inactive or unlinked global users before invoking the transfer function", () => {
    const start = api.indexOf('app.post("/api/v1/admin/projects/:projectId/pm-transfer"');
    const end = api.indexOf('app.patch("/api/v1/admin/users/:id/status"', start);
    const route = api.slice(start, end);
    const identityCheck = route.indexOf("SELECT is_active, neon_auth_user_id FROM public.users");
    const transferFunction = route.indexOf("pke_admin_transfer_project_pm");
    expect(start).toBeGreaterThanOrEqual(0);
    expect(identityCheck).toBeGreaterThanOrEqual(0);
    expect(identityCheck).toBeLessThan(transferFunction);
    expect(route).toContain("FOR UPDATE");
    expect(route).toContain('code: "PM_USER_NOT_READY"');
  });

  it("requires the authenticated PM account to remain active and Auth-linked before Project creation", () => {
    const start = api.indexOf('app.post("/api/v1/pm/projects"');
    const end = api.indexOf('app.get("/api/v1/admin/pm-appointments"', start);
    const route = api.slice(start, end);
    const identityCheck = route.indexOf("SELECT is_active, neon_auth_user_id FROM public.users");
    const createFunction = route.indexOf("pke_pm_create_project");
    expect(start).toBeGreaterThanOrEqual(0);
    expect(identityCheck).toBeGreaterThanOrEqual(0);
    expect(identityCheck).toBeLessThan(createFunction);
    expect(route).toContain("PM_IDENTITY_NOT_READY");
  });
});
