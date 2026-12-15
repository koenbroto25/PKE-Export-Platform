import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Client } = pg;
const EXPECTED_HOST = "ep-odd-resonance-b3zb42fw.c-4.ap-southeast-1.aws.neon.tech";
const EXPECTED_DATABASE = "pke_acceptance";
const EXPECTED_ROLE = "neondb_owner";
const EXPECTED_SHA256 = "87d10a5c9abf9d0685e4f873c2bc5a206b9567b327d92ce8e1ad285075031e70";
const MIGRATION_PATH = new URL("../../migrations/143_pm_candidate_provisioning.sql", import.meta.url);
const FUNCTION_SIGNATURE = "public.pke_admin_provision_pm_candidate(text,text,text)";

async function main() {
  const rawUrl = process.env.PKE_ACCEPTANCE_OWNER_DATABASE_URL;
  if (!rawUrl) throw new Error("PKE_ACCEPTANCE_OWNER_DATABASE_URL is required.");
  if (process.env.VERCEL || process.env.VERCEL_ENV) throw new Error("Migration 143 acceptance runner is CI-only, never Vercel.");
  const url = new URL(rawUrl);
  const host = url.hostname.replace(/-pooler(?=\\.)/, "");
  const database = decodeURIComponent(url.pathname.replace(/^\\//, ""));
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
  if (actualSha !== EXPECTED_SHA256) throw new Error("Migration 143 checksum mismatch; refusing to apply.");

  const client = new Client({ connectionString: rawUrl, ssl: { rejectUnauthorized: true }, connectionTimeoutMillis: 15000 });
  try {
    await client.connect();
    const identity = await client.query("SELECT current_database() AS db,current_user AS usr,session_user AS sess");
    if (identity.rows[0]?.db !== EXPECTED_DATABASE ||
        identity.rows[0]?.usr !== EXPECTED_ROLE ||
        identity.rows[0]?.sess !== EXPECTED_ROLE) {
      throw new Error("Migration 143 target identity proof failed.");
    }

    await client.query(sql);

    const postflight = await client.query(
      `SELECT
         p.prosecdef AS security_definer,
         pg_get_userbyid(p.proowner) AS function_owner,
         p.proconfig AS function_config,
         has_function_privilege('app_runtime_secure', p.oid, 'EXECUTE') AS runtime_execute,
         has_function_privilege('public', p.oid, 'EXECUTE') AS public_execute,
         pg_get_functiondef(p.oid) AS function_definition
       FROM pg_proc p
       WHERE p.oid = $1::regprocedure`,
      [FUNCTION_SIGNATURE],
    );
    if (postflight.rows.length !== 1) throw new Error("Migration 143 function was not created.");
    const result = postflight.rows[0];
    if (result.security_definer !== true ||
        result.function_owner !== EXPECTED_ROLE ||
        !Array.isArray(result.function_config) ||
        !result.function_config.includes("search_path=pg_catalog, public") ||
        result.runtime_execute !== true ||
        result.public_execute !== false ||
        !String(result.function_definition).includes("VALUES (v_email, v_name, 'pm', NULL, false")) {
      throw new Error("Migration 143 postflight failed owner, SECURITY DEFINER, search_path, ACL, or PM-role verification.");
    }
    console.log("PKE_ACCEPTANCE_MIGRATION_143_PASS", JSON.stringify({
      database: EXPECTED_DATABASE,
      sha256: actualSha,
      function_owner: result.function_owner,
      security_definer: result.security_definer,
      function_config: result.function_config,
      runtime_execute: result.runtime_execute,
      public_execute: result.public_execute,
    }));
  } finally {
    await client.end().catch(() => undefined);
  }
}

main().catch(error => {
  console.error("PKE_ACCEPTANCE_MIGRATION_143_BLOCKED:", error?.message || "unknown error");
  process.exitCode = 1;
});
