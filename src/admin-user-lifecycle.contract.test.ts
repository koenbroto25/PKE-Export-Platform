import { describe, expect, it } from "vitest";
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const INDEX = readFileSync(join(__dirname, "index.ts"), "utf8");
const APP = readFileSync(join(__dirname, "../frontend/src/App.tsx"), "utf8");
const AUTH = readFileSync(join(__dirname, "../frontend/src/auth-client.ts"), "utf8");
const PM_APPOINTMENT_ROLE_GUARD_133 = readFileSync(join(__dirname, "../migrations/133_pm_appointment_role_guard.sql"), "utf8");
const PM_APPOINTMENT_ROLE_GUARD_133_SHA256 = "e80fd4b1f76b7bdaf190166c807e72122986108d9d968d535bf0988cd80653a2";
const GLOBAL_PM_APPOINTMENT_144 = readFileSync(join(__dirname, "../migrations/144_global_user_registry_pm_appointment.sql"), "utf8");
const PM_CANDIDATE_REGISTRY_132 = readFileSync(join(__dirname, "../migrations/132_pm_candidate_registry.sql"), "utf8");
const PM_CANDIDATE_REGISTRY_132_SHA256 = "556f83b211df62e93f14bdc7b0ee3a6bd87bb4e72612114c1c9894d71528cabf";
const PM_CANDIDATE_PROVISION_143 = readFileSync(join(__dirname, "../migrations/143_pm_candidate_provisioning.sql"), "utf8");
const PM_CANDIDATE_PROVISION_143_SHA256 = "87d10a5c9abf9d0685e4f873c2bc5a206b9567b327d92ce8e1ad285075031e70";

function routeBlock(routeStart: string, max = 7000) {
  const i = INDEX.indexOf(routeStart);
  expect(i, "route should exist: " + routeStart).toBeGreaterThanOrEqual(0);
  return INDEX.slice(i, i + max);
}

describe("Admin-managed global user lifecycle contract", () => {
  it("protects the user directory with server-side authentication and Admin authorization", () => {
    const block = routeBlock('app.get("/api/v1/users"');
    expect(block).toMatch(/app\.get\(["']\/api\/v1\/users["']\s*,\s*requireAuth\s*,\s*requireAdmin/);
    expect(block).toContain("pke_admin_list_users");
  });

  it("fails closed unless Admin provisioning and signed webhook sync are enabled", () => {
    const block = routeBlock('app.post("/api/v1/admin/users/provision"');
    expect(block).toMatch(/app\.post\(["']\/api\/v1\/admin\/users\/provision["']\s*,\s*requireAuth\s*,\s*requireAdmin/);
    expect(block).toContain('NEON_AUTH_ADMIN_PROVISIONING_READY !== "true"');
    expect(block).toContain('NEON_AUTH_WEBHOOK_ENABLED !== "true"');
    expect(block).toContain("pke_admin_provision_user");
  });

  it("accepts identity linking only from a verified signed provider webhook", () => {
    const block = routeBlock('app.post("/api/v1/webhooks/neon-auth"');
    expect(block).toContain("verifyNeonAuthWebhook");
    expect(block).toContain('verified.eventType === "user.before_create"');
    expect(block).toContain('verified.eventType === "user.created"');
    expect(block).toContain("pke_is_preprovisioned_email");
    expect(block).toContain("createHash(\"sha256\")");
    expect(block).toContain("pke_link_neon_auth_identity_from_webhook");
    expect(block).toContain("toStableNeonAuthEventUuid(verified.eventType, verified.eventId)");
    expect(block).not.toMatch(/INSERT\s+INTO\s+neon_auth/i);
  });

  it("requires an Admin for global activation and delegates eligibility/audit checks to SQL", () => {
    const block = routeBlock('app.patch("/api/v1/admin/users/:id/status"');
    expect(block).toMatch(/app\.patch\(["']\/api\/v1\/admin\/users\/:id\/status["']\s*,\s*requireAuth\s*,\s*requireAdmin/);
    expect(block).toContain("pke_admin_set_user_active");
  });

  it("uses the Neon Auth Admin SDK for create, ban, unban and session revocation", () => {
    for (const method of ["createUser", "banUser", "unbanUser", "revokeUserSessions"]) {
      expect(AUTH).toContain(method);
      expect(APP).toContain("authClient.admin." + method);
    }
  });

  it("deactivates PKE access before banning the Auth identity and revoking sessions", () => {
    const i = APP.indexOf("const updateGlobalStatus");
    const block = APP.slice(i, i + 4200);
    const disable = block.indexOf("isActive: false");
    const ban = block.indexOf("authClient.admin.banUser");
    const revoke = block.indexOf("authClient.admin.revokeUserSessions");
    expect(disable).toBeGreaterThanOrEqual(0);
    expect(ban).toBeGreaterThan(disable);
    expect(revoke).toBeGreaterThan(ban);
  });

  it("unbans the Auth identity before reactivating the PKE account", () => {
    const i = APP.indexOf("const updateGlobalStatus");
    const block = APP.slice(i, i + 4200);
    const unban = block.indexOf("authClient.admin.unbanUser");
    const activate = block.indexOf("isActive: true");
    expect(unban).toBeGreaterThanOrEqual(0);
    expect(activate).toBeGreaterThan(unban);
  });

  it("keeps project role and membership changes separate from global account status", () => {
    const i = APP.indexOf("const addMemberToProject");
    const block = APP.slice(i, i + 2600);
    expect(block).toContain("projectRoleId");
    expect(block).toContain("/admin/projects/");
    expect(block).not.toContain("isActive: true");
    expect(block).not.toContain("isActive: false");
  });

  it("issues a one-time temporary password after signed webhook identity linking and requires email OTP before PM login", () => {
    const factoryStart = APP.indexOf("const makeTemporaryPassword");
    const start = APP.indexOf("const createAccount");
    const end = APP.indexOf("const updateGlobalStatus", start);
    const factory = APP.slice(factoryStart, start);
    const block = APP.slice(start, end);
    expect(factory).toContain("window.crypto.getRandomValues");
    expect(block).toContain("authClient.admin.createUser");
    expect(block).toContain("const temporaryPassword = makeTemporaryPassword()");
    expect(block).toContain("linkedUser");
    expect(block).toContain("neon_auth_user_id");
    expect(block).toContain("for (let attempt = 0; attempt < 20; attempt += 1)");
    expect(block).toContain("Production identity linking is performed by the signed webhook.");
    expect(block).not.toContain("/password-reset");
    expect(block).toContain("setInviteSentEmail(email)");
    expect(block).toContain("setIssuedCredential({ email, password: temporaryPassword })");
    expect(block).toContain("verifikasi email OTP sebelum login");
    expect(APP).toContain("requestEmailVerification");
    expect(APP).toContain("authClient.emailOtp.sendVerificationOtp");
    expect(APP).toContain("authClient.emailOtp.verifyEmail");
    expect(APP).toContain("Belum verifikasi email? Kirim kode OTP");
    expect(APP).toContain("Password awal sementara — tampil satu kali");
    expect(block).not.toMatch(/localStorage|sessionStorage|console\\.(log|info|debug)/);
    expect(block).not.toContain("setTemporaryCredential");
    expect(APP).toContain("Password awal sementara — tampil satu kali");
  });

  it("keeps Admin password reset as a provider reset request, never a server-side password assignment", () => {
    const block = routeBlock('app.post("/api/v1/admin/users/:id/password-reset"', 5200);
    expect(block).toMatch(/app\.post\(["']\/api\/v1\/admin\/users\/:id\/password-reset["']\s*,\s*requireAuth\s*,\s*requireAdmin/);
    expect(block).toContain('new URL("request-password-reset", parsed.href.endsWith("/") ? parsed.href : `${parsed.href}/`)');
    expect(block).not.toMatch(/newPassword|password_hash/i);
  });
  it("does not expose the legacy database-only revoke-session route", () => {
    expect(INDEX).not.toContain('app.post("/api/v1/auth/revoke-session"');
    expect(INDEX).not.toContain("UPDATE users SET is_active = false");
    expect(APP).toContain("authClient.admin.revokeUserSessions");
  });


  it("enforces PM role, active account and Neon Auth linkage inside the SECURITY DEFINER appointment function", () => {
    expect(crypto.createHash("sha256").update(PM_APPOINTMENT_ROLE_GUARD_133).digest("hex")).toBe(PM_APPOINTMENT_ROLE_GUARD_133_SHA256);
    expect(PM_APPOINTMENT_ROLE_GUARD_133).toContain("CREATE OR REPLACE FUNCTION public.pke_admin_appoint_pm");
    expect(PM_APPOINTMENT_ROLE_GUARD_133).toContain("SECURITY DEFINER");
    expect(PM_APPOINTMENT_ROLE_GUARD_133).toContain("SET search_path TO 'pg_catalog', 'public'");
    expect(PM_APPOINTMENT_ROLE_GUARD_133).toContain("v_user.role::text IS DISTINCT FROM 'pm'");
    expect(PM_APPOINTMENT_ROLE_GUARD_133).toContain("v_user.is_active IS DISTINCT FROM true");
    expect(PM_APPOINTMENT_ROLE_GUARD_133).toContain("v_user.neon_auth_user_id IS NULL");
    expect(PM_APPOINTMENT_ROLE_GUARD_133).toContain("FOR UPDATE");
    expect(PM_APPOINTMENT_ROLE_GUARD_133).toContain("USING ERRCODE = '42501'");
    expect(PM_APPOINTMENT_ROLE_GUARD_133).toContain("USING ERRCODE = '23514'");
    expect(PM_APPOINTMENT_ROLE_GUARD_133).not.toMatch(/CREATE TABLE|DROP TABLE|TRUNCATE/i);
  });

  it("integrates the Global User Registry with Admin-only PM appointment governance", () => {
    const route = routeBlock('app.get("/api/v1/admin/pm-candidates"', 1800);
    expect(route).toContain("requireAuth, requireAdmin");
    expect(route).toContain("pke_admin_list_pm_candidates");
    expect(route).toContain('Cache-Control", "no-store"');
    const appointmentRoute = routeBlock('app.post("/api/v1/admin/pm-appointments"', 2200);
    expect(appointmentRoute).not.toContain("role::text AS role");
    expect(appointmentRoute).not.toContain("eligible.role!==\"pm\"");
    expect(appointmentRoute).toContain("eligible.is_active!==true");
    expect(appointmentRoute).toContain("eligible.neon_auth_user_id");
    expect(appointmentRoute).toContain("FOR UPDATE");
    expect(appointmentRoute.indexOf("FOR UPDATE")).toBeLessThan(appointmentRoute.indexOf("pke_admin_appoint_pm"));
    expect(APP).toContain("get('/admin/pm-candidates')");
    expect(APP).toContain("candidate_state==='ready_for_appointment'");
    expect(APP).not.toContain("Tambah Calon PM");
    expect(APP).toContain("Semua pengguna aktif dan terhubung dapat dipertimbangkan untuk Global PM Appointment");
    expect(APP).toContain("/admin/users/provision");
    expect(APP).toContain("manualTrialRequested?(users.data?.users||[])");
    const migration = PM_CANDIDATE_REGISTRY_132;
    expect(crypto.createHash("sha256").update(migration).digest("hex")).toBe(PM_CANDIDATE_REGISTRY_132_SHA256);
    expect(migration).toContain("CREATE INDEX IF NOT EXISTS idx_approval_events_pm_provisioned_user");
    expect(migration).toContain("CREATE OR REPLACE FUNCTION public.pke_admin_list_pm_candidates");
    expect(migration).toContain("SECURITY DEFINER");
    expect(migration).toContain("SET search_path TO 'pg_catalog', 'public'");
    expect(migration).toContain("REVOKE ALL ON FUNCTION");
    expect(migration).toContain("GRANT EXECUTE ON FUNCTION");
    expect(migration).not.toMatch(/CREATE TABLE/i);
  });



  it("decouples global PM appointment eligibility from global user role while preserving active/Auth-linked checks", () => {
    expect(GLOBAL_PM_APPOINTMENT_144).toContain("CREATE OR REPLACE FUNCTION public.pke_admin_appoint_pm");
    expect(GLOBAL_PM_APPOINTMENT_144).toContain("SECURITY DEFINER");
    expect(GLOBAL_PM_APPOINTMENT_144).toContain("SET search_path TO 'pg_catalog', 'public'");
    expect(GLOBAL_PM_APPOINTMENT_144).toContain("v_user.is_active IS DISTINCT FROM true");
    expect(GLOBAL_PM_APPOINTMENT_144).toContain("v_user.neon_auth_user_id IS NULL");
    expect(GLOBAL_PM_APPOINTMENT_144).not.toContain("v_user.role");
    expect(GLOBAL_PM_APPOINTMENT_144).toContain("FOR UPDATE");
    expect(GLOBAL_PM_APPOINTMENT_144).toContain("has_function_privilege('public'");
    expect(GLOBAL_PM_APPOINTMENT_144).not.toMatch(/CREATE TABLE|DROP TABLE|TRUNCATE/i);
    const appointmentRoute = routeBlock('app.post("/api/v1/admin/pm-appointments"', 2200);
    expect(appointmentRoute).not.toContain("eligible.role");
    expect(appointmentRoute).toContain("eligible.is_active!==true");
    expect(appointmentRoute).toContain("eligible.neon_auth_user_id");
  });

  it("keeps migration 143 historical while routing all new PM candidates through global user provisioning", () => {
    expect(crypto.createHash("sha256").update(PM_CANDIDATE_PROVISION_143).digest("hex")).toBe(PM_CANDIDATE_PROVISION_143_SHA256);
    expect(PM_CANDIDATE_PROVISION_143).toContain("CREATE OR REPLACE FUNCTION public.pke_admin_provision_pm_candidate");
    expect(PM_CANDIDATE_PROVISION_143).toContain("VALUES (v_email, v_name, 'pm', NULL, false");
    expect(PM_CANDIDATE_PROVISION_143).toContain("public.pke_is_platform_admin()");
    expect(PM_CANDIDATE_PROVISION_143).toContain("REVOKE ALL ON FUNCTION public.pke_admin_provision_pm_candidate(text, text, text) FROM PUBLIC");
    expect(PM_CANDIDATE_PROVISION_143).toContain("GRANT EXECUTE ON FUNCTION public.pke_admin_provision_pm_candidate(text, text, text) TO app_runtime_secure");
    expect(PM_CANDIDATE_PROVISION_143).not.toMatch(/CREATE TABLE|DROP TABLE|TRUNCATE/i);
    const route = routeBlock('app.post("/api/v1/admin/pm-candidates/provision"', 1900);
    expect(route).toContain("requireAuth, requireAdmin");
    expect(route).toContain("pke_admin_provision_user");
    expect(route).toContain("NEON_AUTH_ADMIN_PROVISIONING_READY");
    expect(route).toContain("NEON_AUTH_WEBHOOK_ENABLED");
    expect(APP).not.toContain("const provisionCandidate=async");
    expect(APP).not.toContain("Tambah Calon PM");
    expect(APP).toContain("post('/admin/users/provision'");
  });




});
