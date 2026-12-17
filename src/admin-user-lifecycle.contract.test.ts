import { describe, expect, it } from "vitest";
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const INDEX = readFileSync(join(__dirname, "index.ts"), "utf8");
const APP = readFileSync(join(__dirname, "../frontend/src/App.tsx"), "utf8");
const AUTH = readFileSync(join(__dirname, "../frontend/src/auth-client.ts"), "utf8");
const BACKEND_AUTH = readFileSync(join(__dirname, "./auth.ts"), "utf8");
const FIRST_ADMIN_BOOTSTRAP_134 = readFileSync(join(__dirname, "../migrations/134_fix_first_admin_bootstrap_audit_actor.sql"), "utf8");
const PM_APPOINTMENT_ROLE_GUARD_133 = readFileSync(join(__dirname, "../migrations/133_pm_appointment_role_guard.sql"), "utf8");
const PM_APPOINTMENT_ROLE_GUARD_133_SHA256 = "e80fd4b1f76b7bdaf190166c807e72122986108d9d968d535bf0988cd80653a2";
const GLOBAL_PM_APPOINTMENT_144 = readFileSync(join(__dirname, "../migrations/144_global_user_registry_pm_appointment.sql"), "utf8");
const PM_CANDIDATE_REGISTRY_132 = readFileSync(join(__dirname, "../migrations/132_pm_candidate_registry.sql"), "utf8");
const PM_CANDIDATE_REGISTRY_132_SHA256 = "556f83b211df62e93f14bdc7b0ee3a6bd87bb4e72612114c1c9894d71528cabf";
const PM_CANDIDATE_PROVISION_143 = readFileSync(join(__dirname, "../migrations/143_pm_candidate_provisioning.sql"), "utf8");
const PM_ACCEPTANCE_TEST = readFileSync(join(__dirname, "integration/acceptance-api-smoke.test.ts"), "utf8");
const PM_ACCEPTANCE_WORKFLOW = readFileSync(join(__dirname, "../.github/workflows/pke-acceptance-database.yml"), "utf8");
const PM_ACCEPTANCE_RUNNER = readFileSync(join(__dirname, "../scripts/test-db/apply-acceptance-migration-143.mjs"), "utf8");
const PACKAGE_JSON = readFileSync(join(__dirname, "../package.json"), "utf8");
const PM_CANDIDATE_PROVISION_143_SHA256 = "87d10a5c9abf9d0685e4f873c2bc5a206b9567b327d92ce8e1ad285075031e70";
const FIRST_ADMIN_BOOTSTRAP_140 = readFileSync(join(__dirname, "../migrations/140_uat_first_admin_uses_pke_role_authority.sql"), "utf8");
const FIRST_ADMIN_BOOTSTRAP_141 = readFileSync(join(__dirname, "../migrations/141_uat_bind_first_admin_bootstrap_to_neon_session.sql"), "utf8");
const FIRST_ADMIN_BOOTSTRAP_137 = readFileSync(join(__dirname, "../migrations/137_preserve_first_admin_provisioning_approval_until_bootstrap.sql"), "utf8");
const FIRST_ADMIN_BOOTSTRAP_138 = readFileSync(join(__dirname, "../migrations/138_fix_first_admin_bootstrap_email_output_ambiguity.sql"), "utf8");
const UAT_PENDING_ADMIN_EMAIL_139 = readFileSync(join(__dirname, "../migrations/139_uat_pending_admin_email_lookup.sql"), "utf8");
const UAT_AUTH_RESUME_148 = readFileSync(join(__dirname, "../migrations/148_uat_first_admin_auth_resume_state.sql"), "utf8");
const PREVIEW_AUTH_WORKFLOW = readFileSync(join(__dirname, "../.github/workflows/persistent-auth-uat-preview.yml"), "utf8");
const PREVIEW_AUTH_SMOKE = readFileSync(join(__dirname, "../scripts/persistent-auth-uat-preview-smoke.mjs"), "utf8");
const SERVICE_WORKER = readFileSync(join(__dirname, "../frontend/public/service-worker.js"), "utf8");
const FRONTEND_INDEX_HTML = readFileSync(join(__dirname, "../frontend/index.html"), "utf8");
const FRONTEND_MAIN = readFileSync(join(__dirname, "../frontend/src/main.tsx"), "utf8");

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
    expect(block).toContain('PKE_PERSISTENT_AUTH_UAT_BRANCH === "true"');
    expect(block).toContain("pke_record_neon_auth_user_created");
    expect(block).toContain("createHash(\"sha256\")");
    expect(block).toContain("pke_link_neon_auth_identity_from_webhook");
    expect(block).toContain("toStableNeonAuthEventUuid(verified.eventType, verified.eventId)");
    expect(block).not.toMatch(/INSERT\s+INTO\s+neon_auth/i);
  });

  it("loads the read-only bootstrap email from the unique pending Admin row in isolated UAT", () => {
    const block = routeBlock('app.get("/api/v1/auth/bootstrap-first-admin/pending-email"', 3200);
    expect(block).toContain('PKE_PERSISTENT_AUTH_UAT_BRANCH === "true"');
    expect(block).toContain('VERCEL_ENV === "preview"');
    expect(block).toContain('VERCEL_GIT_COMMIT_REF === "main"');
    expect(block).toContain("public.pke_get_pending_first_admin_auth_state()");
    expect(block).not.toContain("FROM public.users");
    expect(UAT_PENDING_ADMIN_EMAIL_139).toContain("SECURITY DEFINER");
    expect(UAT_PENDING_ADMIN_EMAIL_139).toContain("eligible_count");
    expect(UAT_PENDING_ADMIN_EMAIL_139).toContain("approver.is_active IS TRUE");
    expect(UAT_AUTH_RESUME_148).toContain("SECURITY DEFINER");
    expect(UAT_AUTH_RESUME_148).toContain("eligible_count");
    expect(UAT_AUTH_RESUME_148).toContain('LEFT JOIN neon_auth."user" AS au');
    expect(UAT_AUTH_RESUME_148).toContain('COALESCE(au."emailVerified", false)');
    expect(UAT_AUTH_RESUME_148).toContain("GRANT EXECUTE ON FUNCTION public.pke_get_pending_first_admin_auth_state() TO app_runtime_secure");
    expect(UAT_AUTH_RESUME_148).toContain("REVOKE ALL ON FUNCTION public.pke_get_pending_first_admin_auth_state() FROM PUBLIC");
    expect(block).toContain("rows.length !== 1");
    expect(block).toContain('Cache-Control", "no-store"');
    expect(APP).toContain("pending-email");
    expect(APP).toContain("setProvisionedEmailLoading");
    expect(APP).toContain("readOnly");
  });

  it("preflights the pending Admin email before Email + Password signup and email verification", () => {
    const block = routeBlock('app.post("/api/v1/auth/bootstrap-first-admin/check-email"', 2400);
    expect(block).toContain('PKE_PERSISTENT_AUTH_UAT_BRANCH === "true"');
    expect(block).toContain('VERCEL_ENV === "preview"');
    expect(block).toContain("pke_is_preprovisioned_email");
    expect(APP).toContain("/api/v1/auth/bootstrap-first-admin/pending-email");
    expect(APP).toContain("setEmail(pendingEmail)");
    expect(APP).not.toContain("useState('koenbroto@gmail.com')");
    expect(APP).toContain("bootstrap-first-admin/check-email");
    expect(APP).toContain("readOnly");
    expect(APP).toContain("authClient.signUp.email");
    expect(APP).toContain("authClient.emailOtp.verifyEmail");
    expect(APP).toContain("authClient.emailOtp.sendVerificationOtp");
    expect(APP).toContain("callbackURL: window.location.origin + '/bootstrap-admin/complete'");
    expect(APP).toContain("BootstrapFirstAdminCompletion");
    expect(APP).toContain("sessionEmail !== pendingEmail");
    expect(APP).toContain("for (let attempt = 0; attempt < 20; attempt += 1)");
    expect(APP).toContain("/auth/bootstrap-first-admin");
    expect(APP).not.toContain("authClient.signIn.social");
    expect(APP).not.toContain("provider: 'google'");
    expect(APP).toContain('autoComplete="one-time-code"');
    expect(APP).toContain('aria-live="polite"');
  });;

  it("does not hardwire the manifest into protected UAT HTML and restores it only outside UAT", () => {
    expect(FRONTEND_INDEX_HTML).not.toContain('<link rel="manifest"');
    expect(FRONTEND_MAIN).toContain("import.meta.env.VITE_PKE_PERSISTENT_AUTH_UAT === 'true'");
    expect(FRONTEND_MAIN).toContain("if (!persistentAuthUatPreview");
    expect(FRONTEND_MAIN).toContain("manifestLink.href = '/manifest.webmanifest'");
    expect(SERVICE_WORKER).toContain("const SHELL = ['/', '/index.html'];");
    expect(SERVICE_WORKER).not.toContain("'/manifest.webmanifest'");
  });

  it("keeps first Admin bootstrap limited to the isolated persistent-Auth UAT Preview", () => {
    const block = routeBlock('app.post("/api/v1/auth/bootstrap-first-admin"', 2200);
    expect(block).toContain('PKE_PERSISTENT_AUTH_UAT_BRANCH === "true"');
    expect(block).toContain('VERCEL_ENV === "preview"');
    expect(block).toContain('VERCEL_GIT_COMMIT_REF === "main"');
    expect(block).toContain("pke_bootstrap_first_neon_auth_admin");
    expect(block).not.toMatch(/req\.body|req\.query|authUserId|neon_auth_user_id/i);
  });


  it("keeps the first Admin provisioning approval pending until the separate bootstrap function activates the account", () => {
    expect(FIRST_ADMIN_BOOTSTRAP_137).toContain("v_first_admin_pending boolean := false");
    expect(FIRST_ADMIN_BOOTSTRAP_137).toContain("active_admin.neon_auth_user_id IS NOT NULL");
    expect(FIRST_ADMIN_BOOTSTRAP_137).toContain("IF NOT v_first_admin_pending THEN");
    expect(FIRST_ADMIN_BOOTSTRAP_137).toContain("UPDATE public.approval_events");
    expect(FIRST_ADMIN_BOOTSTRAP_137).toContain("END IF;");
    expect(FIRST_ADMIN_BOOTSTRAP_137).toContain("'linked_pending_first_admin_bootstrap'");
    expect(FIRST_ADMIN_BOOTSTRAP_137).toContain("'first_admin_bootstrap_pending', v_first_admin_pending");
    expect(FIRST_ADMIN_BOOTSTRAP_137).not.toContain("SET is_active = true");
  });

  it("runs hosted Auth acceptance manually and fails closed when the protected Preview bypass credential is missing", () => {
    expect(PREVIEW_AUTH_WORKFLOW).toContain("workflow_dispatch:");
    expect(PREVIEW_AUTH_WORKFLOW).toContain("VERCEL_AUTOMATION_BYPASS_SECRET: ${{ secrets.VERCEL_AUTOMATION_BYPASS_SECRET }}");
    expect(PREVIEW_AUTH_WORKFLOW).toContain("- name: Require CI-only Preview credential");
    expect(PREVIEW_AUTH_WORKFLOW).toMatch(/VERCEL_AUTOMATION_BYPASS_SECRET is required/);
    expect(PREVIEW_AUTH_WORKFLOW).toMatch(/exit 1/);
    expect(PREVIEW_AUTH_WORKFLOW).not.toContain("steps.preview_access.outputs.available");
  });

  it("requires a verified matching Neon session for first Admin bootstrap", () => {
    expect(INDEX).toContain("verifyNeonAuthSessionToken(bearer[1])");
    expect(INDEX).toContain(String.raw`const bearer = /^Bearer\s+`);
    expect(INDEX).toContain("pke_bootstrap_first_neon_auth_admin($1::uuid)");
    expect(INDEX).toContain("AUTHENTICATION_REQUIRED");
    expect(INDEX).toContain("INVALID_OR_EXPIRED_TOKEN");
    expect(INDEX).not.toContain("pke_bootstrap_first_neon_auth_admin()");
    expect(BACKEND_AUTH).toContain("export async function verifyNeonAuthSessionToken(token: string): Promise<string | null>");
    expect(BACKEND_AUTH).toContain("verified.payload.exp <= Math.floor(Date.now() / 1000)");
    expect(BACKEND_AUTH).toContain("UUID_PATTERN.test(subject)");
    expect(FIRST_ADMIN_BOOTSTRAP_141).toContain("au.id = p_auth_user_id");
    expect(FIRST_ADMIN_BOOTSTRAP_141).toContain("au.\"emailVerified\" IS TRUE");
    expect(FIRST_ADMIN_BOOTSTRAP_141).toContain("nr.event_type = 'user.created'");
    expect(FIRST_ADMIN_BOOTSTRAP_141).toContain("approver.id <> pu.id");
    expect(FIRST_ADMIN_BOOTSTRAP_141).toContain("REVOKE EXECUTE ON FUNCTION public.pke_bootstrap_first_neon_auth_admin() FROM app_runtime_secure");
    expect(FIRST_ADMIN_BOOTSTRAP_141).toContain("GRANT EXECUTE ON FUNCTION public.pke_bootstrap_first_neon_auth_admin(uuid) TO app_runtime_secure");
    const recoveryBlock = APP.slice(APP.indexOf("function IdentityLinkRequired"), APP.indexOf("function LoginPage"));
    expect(recoveryBlock).toContain("await post('/auth/bootstrap-first-admin', {})");
    expect(recoveryBlock).not.toContain("postPublic('/auth/bootstrap-first-admin'");
  });

  it("preflights unprovisioned addresses without calling Neon Auth sign-up", () => {
    expect(PREVIEW_AUTH_SMOKE).toContain("/api/v1/auth/bootstrap-first-admin/check-email");
    expect(PREVIEW_AUTH_SMOKE).toContain("/api/v1/auth/bootstrap-first-admin/pending-email");
    expect(PREVIEW_AUTH_SMOKE).toContain("pendingAdminConfig.email.toLowerCase() === displayedAdminEmail.toLowerCase()");
    expect(PREVIEW_AUTH_SMOKE).toContain("PKE_ADMIN_PROVISION_REQUIRED");
    expect(PREVIEW_AUTH_SMOKE).toContain("Email Admin UAT yang diprovisikan");
    expect(PREVIEW_AUTH_SMOKE).toContain("page.waitForFunction");
    expect(PREVIEW_AUTH_SMOKE).toContain("Pending Admin mailbox did not load into the read-only UI input");
    expect(PREVIEW_AUTH_SMOKE).toContain(String.raw`/^[^@\s]+@[^@\s]+\.[^@\s]+$/`);
    expect(PREVIEW_AUTH_SMOKE).toContain("element.readOnly");
    expect(PREVIEW_AUTH_SMOKE).toContain("neonSignupRequests === 0");
    expect(PREVIEW_AUTH_SMOKE).toContain("provisionedPreflight.status === 200");
    expect(PREVIEW_AUTH_SMOKE).toContain("manifestLinkCount === 0");
    expect(PREVIEW_AUTH_SMOKE).not.toContain("authClient.signUp.email");
    expect(PREVIEW_AUTH_SMOKE).not.toContain("Unexpectedly accepted");
  });

  it("qualifies the pending Admin email lookup against the bootstrap RETURNS TABLE output parameter", () => {
    expect(FIRST_ADMIN_BOOTSTRAP_138).toContain("SELECT u.* INTO v_pke_user");
    expect(FIRST_ADMIN_BOOTSTRAP_138).toContain("FROM public.users AS u");
    expect(FIRST_ADMIN_BOOTSTRAP_138).toContain("lower(u.email) = v_email");
    expect(FIRST_ADMIN_BOOTSTRAP_138).toContain("FOR UPDATE OF u");
    expect(FIRST_ADMIN_BOOTSTRAP_138).not.toMatch(/WHERE\s+lower\(email\)\s*=\s*v_email/i);
  });

  it("returns stable, non-sensitive failure codes for first Admin bootstrap blockers", () => {
    const block = routeBlock('app.post("/api/v1/auth/bootstrap-first-admin"', 3000);
    expect(block).toContain("AUTH_ADMIN_IDENTITY_NOT_READY");
    expect(block).toContain("BOOTSTRAP_APPROVER_INVALID");
    expect(block).toContain("BOOTSTRAP_STATE_CONFLICT");
    expect(block).toContain("BOOTSTRAP_NOT_READY");
    expect(block).toContain("sqlState");
  });

  it("requires authenticated Platform Admin context for receipt reconciliation", () => {
    const block = routeBlock('app.post("/api/v1/admin/provisioning/reconcile"', 2600);
    expect(block).toContain("requireAuth, requireAdmin");
    expect(block).toContain("set_config('app.current_user_id'");
    expect(block).toContain("pke_reconcile_neon_auth_user_created");
  });

  it("uses Email + Password and email OTP for isolated first-Admin bootstrap without social login", () => {
    expect(AUTH).toContain("signUp: {");
    expect(AUTH).toContain("signIn: {");
    expect(AUTH).toContain("emailOtp: {");
    expect(AUTH).toContain("client.emailOtp?.verifyEmail");
    expect(AUTH).toContain("client.emailOtp?.sendVerificationOtp");
    expect(AUTH).not.toContain("social: async");
    expect(AUTH).not.toContain("client.signIn?.social");
    expect(APP).toContain("BootstrapFirstAdminPage");
    expect(APP).toContain("authClient.signUp.email");
    expect(APP).toContain("authClient.emailOtp.verifyEmail");
    expect(APP).toContain("authClient.emailOtp.sendVerificationOtp");
    expect(APP).toContain("BootstrapFirstAdminCompletion");
    expect(APP).toContain("Aktivasi Admin UAT");
    expect(APP).not.toContain("authClient.signIn.social");
    expect(APP).not.toContain("provider: 'google'");
    expect(APP).toContain('autoComplete="one-time-code"');
    expect(APP).toContain("VITE_PKE_PERSISTENT_AUTH_UAT === 'true'");
    expect(APP).toContain("persistentAuthUatUiEnabled ? <BootstrapFirstAdminPage");
    expect(APP).toContain("persistentAuthUatUiEnabled && <Link");
  });;

  it("preserves the independent active Admin provisioner in the first-Admin bootstrap audit", () => {
    expect(FIRST_ADMIN_BOOTSTRAP_134).toContain("v_approver_id uuid");
    expect(FIRST_ADMIN_BOOTSTRAP_134).toContain("approver.role::text = 'admin'");
    expect(FIRST_ADMIN_BOOTSTRAP_134).toContain("approver.is_active IS TRUE");
    expect(FIRST_ADMIN_BOOTSTRAP_134).toContain("v_approver_id = v_pke_user.id");
    expect(FIRST_ADMIN_BOOTSTRAP_134).toContain("'neon_auth_first_admin_bootstrapped'");
    expect(FIRST_ADMIN_BOOTSTRAP_134).toContain("v_approver_id, 'succeeded'");
    expect(FIRST_ADMIN_BOOTSTRAP_134).toContain("(v_approver_id, 'user', 'admin'");
    expect(FIRST_ADMIN_BOOTSTRAP_134).not.toContain("v_pke_user.id, 'system', 'admin'");
  });

  it("uses the PKE provisioned Admin row as the role authority for first Neon Auth bootstrap", () => {
    expect(FIRST_ADMIN_BOOTSTRAP_140).not.toContain("au.role = 'admin'");
    expect(FIRST_ADMIN_BOOTSTRAP_140).toContain('au."emailVerified" IS TRUE');
    expect(FIRST_ADMIN_BOOTSTRAP_140).toContain("COALESCE(au.banned, false) IS FALSE");
    expect(FIRST_ADMIN_BOOTSTRAP_140).toContain("pu.role::text = 'admin'");
    expect(FIRST_ADMIN_BOOTSTRAP_140).toContain("ae.action = 'admin_user_provisioned'");
    expect(FIRST_ADMIN_BOOTSTRAP_140).toContain("public.neon_auth_webhook_receipts");
    expect(FIRST_ADMIN_BOOTSTRAP_140).toContain("approver.role::text = 'admin'");
    expect(FIRST_ADMIN_BOOTSTRAP_140).toContain("approver.is_active IS TRUE");
    expect(FIRST_ADMIN_BOOTSTRAP_140).toContain("v_approver_id = v_pke_user.id");
    expect(FIRST_ADMIN_BOOTSTRAP_140).toContain("SET neon_auth_user_id = v_auth_id");
    expect(FIRST_ADMIN_BOOTSTRAP_140).toContain("is_active = true");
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
    expect(block).toContain("persistentAuthUatUiEnabled");
    expect(block).toContain("post('/admin/provisioning/reconcile', {})");
    expect(block).toContain("for (let attempt = 0; attempt < 20; attempt += 1)");
    expect(block).toContain("Activate PKE only after the signed webhook has linked the provider identity.");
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



  it("wires PM candidate provisioning into the explicit isolated acceptance workflow", () => {
    const pmLifecycleStart = PM_ACCEPTANCE_TEST.indexOf('it("provisions an SD PM');
    const pmLifecycle = PM_ACCEPTANCE_TEST.slice(pmLifecycleStart, pmLifecycleStart + 6200);
    expect(pmLifecycle).toContain('/api/v1/admin/pm-candidates/provision');
    expect(pmLifecycle).toContain('role: "pm"');
    expect(pmLifecycle).toContain('createTestJwt(pmAuthUserId, "pm", false)');
    expect(PM_ACCEPTANCE_WORKFLOW).toContain("confirm_acceptance_database");
    expect(PM_ACCEPTANCE_WORKFLOW).toContain("apply-acceptance-migration-143.mjs");
    expect(PM_ACCEPTANCE_RUNNER).toContain("pke_acceptance");
    expect(PM_ACCEPTANCE_RUNNER).toContain("87d10a5c9abf9d0685e4f873c2bc5a206b9567b327d92ce8e1ad285075031e70");
    expect(PM_ACCEPTANCE_RUNNER).toContain("migrations/143_pm_candidate_provisioning.sql");
    expect(PACKAGE_JSON).toContain("node --check scripts/test-db/apply-acceptance-migration-143.mjs");
  });


});
