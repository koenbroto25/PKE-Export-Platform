import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "migration_release_manifest_global_user_registry_pm_appointment_144.json"), "utf8"));
const migrationPath = path.join(root, "migrations/144_global_user_registry_pm_appointment.sql");
const sql = fs.readFileSync(migrationPath);
const actual = crypto.createHash("sha256").update(sql).digest("hex");
const expected = "200f0b091ae9b0b00a75b50d47c4a663bd7f133802f7edd781d2d30ebaa460cd";
const fail = (message) => { console.error("FAIL:", message); process.exitCode = 1; };

if (manifest.migrations?.length !== 1) fail("Manifest must pin exactly Migration 144.");
const entry = manifest.migrations?.[0];
if (entry?.migration_number !== 144 || entry?.filename !== "144_global_user_registry_pm_appointment.sql") fail("Migration identity mismatch.");
if (entry?.sha256 !== expected || actual !== expected) fail("Migration 144 SHA-256 mismatch.");
if (manifest.production_application !== "not_authorized") fail("Production must remain unauthorized.");
if (manifest.uat_application?.status !== "retired_not_applied" || manifest.uat_application?.retired_on !== "2026-12-20") fail("Manifest must record the retired, unapplied UAT state.");
if (manifest.target_environment?.includes("pke_acceptance") || manifest.target_environment?.includes("UAT only")) fail("Retired UAT target must not remain as an active target environment.");
if (!sql.toString("utf8").startsWith("-- PKE Migration 144:")) fail("Unexpected SQL header.");
const source = sql.toString("utf8");
for (const token of [
  "CREATE OR REPLACE FUNCTION public.pke_admin_appoint_pm",
  "SECURITY DEFINER",
  "SET search_path TO 'pg_catalog', 'public'",
  "public.pke_is_platform_admin()",
  "v_user.is_active IS DISTINCT FROM true",
  "v_user.neon_auth_user_id IS NULL",
  "FOR UPDATE",
  "public.pm_appointment_events",
  "IF has_function_privilege('app_runtime_secure'",
  "IF has_function_privilege('public'"
]) if (!source.includes(token)) fail("Migration source is missing required safety invariant: " + token);
if (/^\s*(DROP TABLE|DROP SCHEMA|TRUNCATE)\b/im.test(source)) fail("Destructive schema/data operation detected.");
if ((source.match(/^BEGIN;$/gm) || []).length !== 1 || (source.match(/^COMMIT;$/gm) || []).length !== 1) fail("Migration must have one explicit transaction boundary.");
const api = fs.readFileSync(path.join(root, "src/index.ts"), "utf8");
const app = fs.readFileSync(path.join(root, "frontend/src/App.tsx"), "utf8");
const registry = fs.readFileSync(path.join(root, "migrations/132_pm_candidate_registry.sql"), "utf8");
if (api.includes('eligible.role!=="pm"')) fail("API still requires global PM role.");
if (!api.includes("pke_admin_provision_user($1::text, $2::text, $3::text)")) fail("PM candidate API alias is not routed to Global User Registry provisioning.");
if (!registry.includes("ae.action = 'admin_user_provisioned'") || registry.includes("u.role = 'pm'")) fail("PM candidate list is not a role-neutral provisioned-user registry.");
if (app.includes("Tambah Calon PM")) fail("PM-only account creation UI still exists.");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
if (!pkg.scripts.test.includes("src/global-user-registry-pm-appointment.contract.test.ts")) fail("Global User Registry contract is not in the root test suite.");
if (process.exitCode) process.exit(process.exitCode);
console.log("PASS: Migration 144 SHA-256, manifest, identity separation, appointment ACL contract, global registry wiring, and Production boundary verified.");
