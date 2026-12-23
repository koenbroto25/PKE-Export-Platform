import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
const migration = read("migrations/145_pm_lifecycle_authorization_and_deactivation.sql");
const api = read("src/index.ts");
const provisioning = read("migrations/132_pm_candidate_registry.sql");

describe("Migration 145 PM lifecycle authorization and deactivation", () => {
  it("requires Admin appointment of an active Auth-linked user provisioned through the Admin registry", () => {
    expect(migration).toContain("public.pke_is_platform_admin()");
    expect(migration).toContain("v_user.is_active IS DISTINCT FROM true");
    expect(migration).toContain("v_user.neon_auth_user_id IS NULL");
    expect(migration).toContain("ae.action = 'admin_user_provisioned'");
    expect(migration).toContain("ae.status = 'succeeded'");
    expect(migration).toContain("pke_pm_appointment_eligibility_guard");
    expect(api).toContain('app.post("/api/v1/admin/users/provision", requireAuth, requireAdmin');
    expect(api).toContain("public.pke_admin_provision_user($1::text, $2::text, $3::text)");
    expect(provisioning).toContain("ae.action = 'admin_user_provisioned'");
    expect(migration).toContain("user.provisioning_restarted_for_legacy_pm");
    expect(migration).toContain("status IN ('pending', 'succeeded')");
  });

  it("requires Project ownership to match an active appointment for the same eligible PM", () => {
    expect(migration).toContain("pke_project_pm_ownership_eligibility_guard");
    expect(migration).toContain("a.id = NEW.appointment_id");
    expect(migration).toContain("a.user_id = NEW.pm_user_id");
    expect(migration).toContain("a.status = 'active'");
    expect(migration).toContain("Project PM ownership can be cleared only by Admin after PM account deactivation");
  });

  it("revokes appointments and PM role assignments and preserves an unassigned Project after account deactivation", () => {
    expect(migration).toContain("pke_user_deactivation_pm_cleanup");
    expect(migration).toContain("OLD.is_active IS TRUE AND NEW.is_active IS FALSE");
    expect(migration).toContain("public.pke_admin_set_pm_appointment_status");
    expect(migration).toContain("public.project_role_assignments");
    expect(migration).toContain("pm_user_id = NULL");
    expect(migration).toContain("appointment_id = NULL");
    expect(migration).toContain("to_pm_user_id, actor_user_id, reason");
    expect(migration).toContain("'project.pm.ownership_cleared_user_deactivated'");
    expect(migration).toContain("'project.pm.assignments_revoked_user_deactivated'");
  });

  it("reconciles legacy unregistered PM accounts and orphaned PM assignments with audit records", () => {
    expect(migration).toContain("SELECT u.id INTO v_admin_id");
    expect(migration).toContain("PERFORM set_config('app.current_user_id', v_admin_id::text, true)");
    expect(migration).toContain("revoked_by = v_admin_id");
    expect(migration).toContain("An active Auth-linked Platform Admin is required for PM legacy reconciliation");
    expect(migration).toContain("project.pm.assignment_revoked_unregistered_legacy_account");
    expect(migration).toContain("user.pm_legacy_account_deactivated_unregistered");
    expect(migration).toContain("u.role::text = 'pm'");
    expect(migration).toContain("v_admin_id, 'user', 'platform_admin'");
  });

  it("allows explicit unassignment without deleting Project or ownership history", () => {
    expect(migration).toContain("ALTER COLUMN pm_user_id DROP NOT NULL");
    expect(migration).toContain("ALTER COLUMN appointment_id DROP NOT NULL");
    expect(migration).toContain("ALTER COLUMN to_pm_user_id DROP NOT NULL");
    expect(migration).toContain("project_pm_ownership_pm_appointment_pair_check");
    expect(migration).toContain("(pm_user_id IS NULL AND appointment_id IS NULL)");
    expect(migration).toContain("project_pm_ownership_events");
  });

  it("keeps existing forced ownership RLS and trigger functions inaccessible to direct runtime execution", () => {
    expect(migration).toContain("Existing Project PM ownership RLS must remain enabled and forced");
    expect(migration).toContain("Existing Project PM ownership event RLS must remain enabled and forced");
    expect(migration).toContain("REVOKE ALL ON FUNCTION public.pke_guard_pm_appointment_eligibility() FROM PUBLIC, app_runtime_secure");
    expect(migration).toContain("REVOKE ALL ON FUNCTION public.pke_guard_project_pm_ownership_eligibility() FROM PUBLIC, app_runtime_secure");
    expect(migration).toContain("REVOKE ALL ON FUNCTION public.pke_after_user_deactivation_pm_cleanup() FROM PUBLIC, app_runtime_secure");
    expect(migration).toContain("Existing Admin PM lifecycle and provisioning function grants must remain intact");
    expect(migration).not.toMatch(/DISABLE\s+ROW\s+LEVEL\s+SECURITY/i);
  });

  it("is transaction-wrapped and contains no destructive table or schema operation", () => {
    expect((migration.match(/^BEGIN;$/gm) || []).length).toBe(1);
    expect((migration.match(/^COMMIT;$/gm) || []).length).toBe(1);
    expect(migration).not.toMatch(/^\s*(DROP TABLE|DROP SCHEMA|TRUNCATE)\b/im);
  });
});
