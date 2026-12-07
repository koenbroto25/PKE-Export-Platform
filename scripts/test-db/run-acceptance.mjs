import { spawn } from "node:child_process";
import pg from "pg";
import { fileURLToPath } from "node:url";

const { Pool } = pg;
const EXPECTED_HOST = "ep-odd-resonance-b3zb42fw.c-4.ap-southeast-1.aws.neon.tech";
const EXPECTED_DATABASE = "pke_acceptance";

function validateUrl(raw, database, role, label) {
  if (!raw) throw new Error(label + " is required.");
  const url = new URL(raw);
  const host = url.hostname.replace(/-pooler(?=\.)/, "");
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
      host !== EXPECTED_HOST ||
      decodeURIComponent(url.pathname.replace(/^\//, "")) !== database ||
      decodeURIComponent(url.username) !== role ||
      !["require", "verify-ca", "verify-full"].includes(url.searchParams.get("sslmode") || "")) {
    throw new Error(label + " does not match the approved same-branch database/role/TLS boundary.");
  }
}

async function main() {
  const runtimeUrl = process.env.PKE_ACCEPTANCE_RUNTIME_DATABASE_URL;
  const ownerUrl = process.env.PKE_ACCEPTANCE_OWNER_DATABASE_URL;
  validateUrl(runtimeUrl, EXPECTED_DATABASE, "app_runtime_secure", "PKE_ACCEPTANCE_RUNTIME_DATABASE_URL");
  validateUrl(ownerUrl, EXPECTED_DATABASE, "neondb_owner", "PKE_ACCEPTANCE_OWNER_DATABASE_URL");
  if (process.env.VERCEL || process.env.VERCEL_ENV) throw new Error("Acceptance test runner is local/CI only, never Vercel.");
  const runtime = new Pool({ connectionString: runtimeUrl, max: 1, ssl: { rejectUnauthorized: true } });
  const owner = new Pool({ connectionString: ownerUrl, max: 1, ssl: { rejectUnauthorized: true } });
  try {
    const identity = await runtime.query(`
      SELECT current_database() AS db, current_user AS usr, session_user AS sess,
             r.rolsuper, r.rolbypassrls, r.rolcreatedb, r.rolcreaterole,
             has_function_privilege(current_user,'public.resolve_pke_user_by_neon_auth_user_id(uuid)','EXECUTE') AS can_resolve,
             has_table_privilege(current_user,'public.pke_project_role_permission_allowlist','SELECT') AS can_read_role_allowlist,
             has_table_privilege(current_user,'public.pke_project_role_permission_allowlist','INSERT') AS can_insert_role_allowlist,
             has_table_privilege(current_user,'public.pke_project_role_permission_allowlist','UPDATE') AS can_update_role_allowlist,
             has_table_privilege(current_user,'public.pke_project_role_permission_allowlist','DELETE') AS can_delete_role_allowlist
      FROM pg_roles r WHERE r.rolname=current_user
    `);
    const row = identity.rows[0];
    if (!row || row.db !== EXPECTED_DATABASE || row.usr !== "app_runtime_secure" ||
        row.sess !== "app_runtime_secure" || row.rolsuper || row.rolbypassrls ||
        row.rolcreatedb || row.rolcreaterole || !row.can_resolve || !row.can_read_role_allowlist ||
        row.can_insert_role_allowlist || row.can_update_role_allowlist || row.can_delete_role_allowlist) {
      throw new Error("Acceptance runtime identity or least-privilege proof failed.");
    }
    const ownerIdentity = await owner.query("SELECT current_database() AS db,current_user AS usr");
    if (ownerIdentity.rows[0]?.db !== EXPECTED_DATABASE || ownerIdentity.rows[0]?.usr !== "neondb_owner") {
      throw new Error("Acceptance fixture owner identity proof failed.");
    }
    const counts = await owner.query(`
      SELECT
        (SELECT count(*)::int FROM information_schema.tables WHERE table_schema='public') AS public_tables,
        (SELECT count(*)::int FROM pg_policies WHERE schemaname='public') AS policies,
        (SELECT count(*)::int FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public') AS functions
    `);
    if (counts.rows[0].public_tables < 100 || counts.rows[0].policies < 100 || counts.rows[0].functions < 50) {
      throw new Error("Acceptance schema is not fully provisioned; refusing API test.");
    }
    console.log("Acceptance database preflight PASS:", JSON.stringify({ identity: {
      database: row.db, role: row.usr, superuser: row.rolsuper, bypassRls: row.rolbypassrls,
      createDb: row.rolcreatedb, createRole: row.rolcreaterole,
      allowlistRead: row.can_read_role_allowlist, allowlistInsert: row.can_insert_role_allowlist,
      allowlistUpdate: row.can_update_role_allowlist, allowlistDelete: row.can_delete_role_allowlist,
    }, schema: counts.rows[0] }));

    const env = {
      ...process.env,
      DATABASE_URL: runtimeUrl,
      PKE_ACCEPTANCE_OWNER_DATABASE_URL: ownerUrl,
      PKE_ACCEPTANCE_TEST_MODE: "true",
      NEON_AUTH_ADMIN_PROVISIONING_READY: "true",
      NEON_AUTH_WEBHOOK_ENABLED: "true",
      NODE_ENV: "test",
      NEON_AUTH_BASE_URL: "https://acceptance.invalid",
      NEON_AUTH_JWKS_URL: "https://acceptance.invalid/.well-known/jwks.json",
    };
    delete env.VERCEL;
    delete env.VERCEL_ENV;
    const vitest = fileURLToPath(new URL("../../node_modules/vitest/vitest.mjs", import.meta.url));
    const child = spawn(process.execPath, [vitest, "run", "--config", "vitest.config.integration.ts", "src/integration/acceptance-api-smoke.test.ts", "--environment", "node"], {
      cwd: fileURLToPath(new URL("../../", import.meta.url)),
      env,
      shell: false,
      windowsHide: true,
      stdio: "inherit",
    });
    const code = await new Promise((resolve, reject) => {
      child.once("error", reject);
      child.once("close", (exitCode, signal) => resolve(signal ? 1 : (exitCode ?? 1)));
    });
    if (code !== 0) throw new Error("Production-handler acceptance tests failed with exit code " + code + ".");
    console.log("ACCEPTANCE_API_SMOKE_PASS");
  } finally {
    await Promise.all([runtime.end(), owner.end()]);
  }
}

main().catch((error) => {
  console.error("ACCEPTANCE_API_TEST_BLOCKED:", error?.message || "unknown error");
  process.exitCode = 1;
});
