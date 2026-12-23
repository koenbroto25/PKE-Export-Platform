import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const manifest = JSON.parse(fs.readFileSync(path.join(root, "migration_release_manifest_p20_pm_lifecycle_145.json"), "utf8"));
const migrationEntry = manifest.migrations?.[0];
const migrationPath = path.join(root, "migrations", "145_pm_lifecycle_authorization_and_deactivation.sql");
const migration = fs.readFileSync(migrationPath);
const sql = migration.toString("utf8");
const actual = crypto.createHash("sha256").update(migration).digest("hex");
const expected = "867e161008d57a64aa52e12b9f85fdae3aa15e9ceaf32a3bde3e3c002edfd719";
const fail = (message) => { console.error("BLOCKED:", message); process.exitCode = 1; };

if (manifest.production_application !== "not_authorized") fail("Production application must remain unauthorized.");
if (manifest.production_preflight_observations?.active_legacy_pm_accounts_without_auth_or_admin_provisioning !== 5 ||
    manifest.production_preflight_observations?.active_pm_role_assignments_without_eligible_active_appointment !== 4 ||
    manifest.production_preflight_observations?.active_pm_appointments_for_ineligible_accounts !== 0 ||
    manifest.production_preflight_observations?.current_project_pm_ownership_rows !== 0) {
  fail("Production legacy PM reconciliation observations do not match the read-only preflight.");
}
if (manifest.owner_approval?.status !== "implementation_approved_database_application_not_approved") fail("Separate Production approval gate is missing.");
if (manifest.uat_application?.status !== "not_used_no_neon_branch") fail("No-branch policy must remain in force.");
if (manifest.migrations?.length !== 1 || migrationEntry?.migration_number !== 145 ||
    migrationEntry?.filename !== "145_pm_lifecycle_authorization_and_deactivation.sql" ||
    migrationEntry?.status !== "prepared" || migrationEntry?.application_status !== "not_applied") {
  fail("Migration 145 release identity or application state is invalid.");
}
if (migrationEntry?.sha256 !== expected || actual !== expected) fail("Migration 145 SHA-256 mismatch.");
if ((sql.match(/^BEGIN;$/gm) || []).length !== 1 || (sql.match(/^COMMIT;$/gm) || []).length !== 1) fail("Migration must have one transaction boundary.");
if (/^\s*(DROP TABLE|DROP SCHEMA|TRUNCATE)\b/im.test(sql)) fail("Destructive table/schema operation detected.");
if (/DISABLE\s+ROW\s+LEVEL\s+SECURITY/i.test(sql)) fail("Migration must not disable RLS.");
for (const token of [
  "ae.action = 'admin_user_provisioned'",
  "ae.status = 'succeeded'",
  "public.pke_is_platform_admin()",
  "pke_pm_appointment_eligibility_guard",
  "pke_project_pm_ownership_eligibility_guard",
  "pke_user_deactivation_pm_cleanup",
  "public.pke_admin_set_pm_appointment_status",
  "ALTER COLUMN pm_user_id DROP NOT NULL",
  "ALTER COLUMN appointment_id DROP NOT NULL",
  "ALTER COLUMN to_pm_user_id DROP NOT NULL",
  "project_pm_ownership_pm_appointment_pair_check",
  "SELECT u.id INTO v_admin_id",
  "PERFORM set_config('app.current_user_id', v_admin_id::text, true)",
  "revoked_by = v_admin_id",
  "An active Auth-linked Platform Admin is required for PM legacy reconciliation",
  "project.pm.assignment_revoked_unregistered_legacy_account",
  "user.pm_legacy_account_deactivated_unregistered",
  "user.provisioning_restarted_for_legacy_pm",
  "REVOKE ALL ON FUNCTION public.pke_admin_provision_user(text,text,text) FROM PUBLIC",
  "GRANT EXECUTE ON FUNCTION public.pke_admin_provision_user(text,text,text) TO app_runtime_secure",
  "status IN ('pending', 'succeeded')"
]) if (!sql.includes(token)) fail("Required PM lifecycle invariant missing: " + token);

const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
if (!pkg.scripts.test?.includes("src/migration-145-pm-lifecycle-authorization.contract.test.ts")) fail("Migration 145 contract test is not included in npm test.");
if (pkg.scripts["verify:pm145-release"] !== "node scripts/verify-pm145-release-package.mjs") fail("Migration 145 release verifier is not registered.");
const workflow = fs.readFileSync(path.join(root, ".github/workflows/unit-tests.yml"), "utf8");
if (!workflow.includes("npm run verify:pm145-release")) fail("Migration 145 verifier is not included in CI.");
const integration = fs.readFileSync(path.join(root, "scripts/test-db/run-integration.mjs"), "utf8");
if (!integration.includes("src/test-db/migration-145.integration.test.ts")) fail("Real PostgreSQL Migration 145 acceptance is not included in CI.");
if (process.exitCode) process.exit(process.exitCode);
console.log("PASS: Migration 145 release pin, Admin-first PM eligibility, deactivation safety, real PostgreSQL test registration, and Production approval boundary verified.");
