import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Client } = pg;
const EXPECTED_HOST = "ep-odd-resonance-b3zb42fw.c-4.ap-southeast-1.aws.neon.tech";
const EXPECTED_DATABASE = "pke_acceptance";
const EXPECTED_ROLE = "neondb_owner";
const EXPECTED_SHA256 = "87d10a5c9abf9d0685e4f873c2bc5a206b9567b327d92ce8e1ad285075031e70";
const MIGRATION_PATH = new URL("../../docs/recovery/release-proposals/../../migrations/143_pm_candidate_provisioning.sql", import.meta.url);

async function main() {
  const rawUrl = process.env.PKE_ACCEPTANCE_OWNER_DATABASE_URL;
  if (!rawUrl) throw new Error("PKE_ACCEPTANCE_OWNER_DATABASE_URL is required.");
  if (process.env.VERCEL || process.env.VERCEL_ENV) throw new Error("Migration 143 acceptance runner is CI-only, never Vercel.");
  const url = new URL(rawUrl);
  const host = url.hostname.replace(/-pooler(?=\.)/, "");
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  const role = decodeURIComponent(url.username);
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
      host !== EXPECTED_HOST ||
      database !== EXPECTED_DATABASE ||
      role !== EXPECTED_ROLE ||
      !["require", "verify-ca", "verify-full"].includes(url.searchParams.get("sslmode") || "")) {
    throw new Error("Acceptance migration target must be the approved pke_acceptance database on the existing Production branch.");
  }

  const sql = await readFile(fileURLToPath(MIGRATION_PATH));
  const actualSha = createHash("sha256").update(sql).digest("hex");
  if (actualSha !== EXPECTED_SHA256) throw new Error("Migration 142 proposal checksum mismatch; refusing to apply.");

  const client = new Client({ connectionString: rawUrl, ssl: { rejectUnauthorized: true }, connectionTimeoutMillis: 15000 });
  try {
    await client.connect();
    const identity = await client.query("SELECT current_database() AS db,current_user AS usr,session_user AS sess");
    if (identity.rows[0]?.db !== EXPECTED_DATABASE ||
        identity.rows[0]?.usr !== EXPECTED_ROLE ||
        identity.rows[0]?.sess !== EXPECTED_ROLE) {
      throw new Error("Migration 143 target identity proof failed.");
    }
    const rls = await client.query(
      `SELECT c.relrowsecurity
         FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname='public' AND c.relname='report_runs'`,
    );
    if (rls.rows.length !== 1 || rls.rows[0].relrowsecurity !== true) {
      throw new Error("report_runs RLS must be enabled before the report worker policy is added.");
    }
    const existingRole = await client.query(
      "SELECT canonical_role_code FROM public.pke_project_role_policy WHERE role_code='accounting_checker'",
    );
    if (existingRole.rows.length && existingRole.rows[0].canonical_role_code !== "accounting_checker") {
      throw new Error("Existing accounting_checker role mapping conflicts with the approved canonical role.");
    }
    const existingPolicy = await client.query(
      "SELECT qual,with_check FROM pg_policies WHERE schemaname='public' AND tablename='report_runs' AND policyname='pke_report_runs_process_own'",
    );
    if (existingPolicy.rows.length) {
      const definition = String(existingPolicy.rows[0].qual || "") + " " + String(existingPolicy.rows[0].with_check || "");
      if (!definition.includes("requested_by") || !definition.includes("reports.create")) {
        throw new Error("Existing report worker policy does not match the expected requester-scoped boundary.");
      }
    }

    await client.query(sql);

    const postflight = await client.query(
      `SELECT
         (SELECT count(*)::int FROM public.permissions WHERE code='accounting.post' AND is_active=true) AS post_permission,
         (SELECT count(*)::int FROM public.pke_project_role_policy WHERE role_code='accounting_checker' AND canonical_role_code='accounting_checker') AS checker_role,
         (SELECT count(*)::int FROM public.pke_project_role_permission_allowlist WHERE role_code='accounting_checker' AND permission_code IN ('project.view','accounting.view','accounting.post')) AS checker_permissions,
         (SELECT count(*)::int FROM public.pke_project_role_permission_allowlist WHERE role_code='accounting' AND permission_code='accounting.post') AS accountant_default_post,
         (SELECT count(*)::int FROM pg_policies WHERE schemaname='public' AND tablename='report_runs' AND policyname='pke_report_runs_process_own') AS report_policy`
    );
    const result = postflight.rows[0];
    if (result.post_permission !== 1 || result.checker_role !== 1 ||
        result.checker_permissions !== 3 || result.accountant_default_post !== 0 || result.report_policy !== 1) {
      throw new Error("Migration 142 postflight did not verify every permission and policy.");
    }
    console.log("PKE_ACCEPTANCE_MIGRATION_143_PASS", JSON.stringify({ database: EXPECTED_DATABASE, sha256: actualSha, ...result }));
  } finally {
    await client.end().catch(() => undefined);
  }
}

main().catch(error => {
  console.error("PKE_ACCEPTANCE_MIGRATION_143_BLOCKED:", error?.message || "unknown error");
  process.exitCode = 1;
});
