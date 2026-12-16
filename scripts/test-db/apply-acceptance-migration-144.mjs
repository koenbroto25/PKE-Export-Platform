import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Client } = pg;
const EXPECTED_HOST = "ep-cold-term-b35ld1wx.c-4.ap-southeast-1.aws.neon.tech";
const EXPECTED_DATABASE = "pke_acceptance";
const EXPECTED_ROLE = "neondb_owner";
const EXPECTED_SHA256 = "200f0b091ae9b0b00a75b50d47c4a663bd7f133802f7edd781d2d30ebaa460cd";
const MIGRATION_PATH = new URL("../../migrations/144_global_user_registry_pm_appointment.sql", import.meta.url);

async function main() {
  const rawUrl = process.env.PKE_ACCEPTANCE_OWNER_DATABASE_URL;
  if (!rawUrl) throw new Error("PKE_ACCEPTANCE_OWNER_DATABASE_URL is required.");
  if (process.env.PKE_ACCEPTANCE_MIGRATION_144_CONFIRM !== EXPECTED_SHA256) {
    throw new Error("Set PKE_ACCEPTANCE_MIGRATION_144_CONFIRM to the exact reviewed SHA-256 to authorize isolated acceptance application.");
  }
  if (process.env.VERCEL || process.env.VERCEL_ENV) throw new Error("Migration 144 runner is CI/operator-only, never Vercel.");
  const url = new URL(rawUrl);
  const host = url.hostname.replace("-pooler.", ".");
  const database = decodeURIComponent(url.pathname.startsWith("/") ? url.pathname.slice(1) : url.pathname);
  const role = decodeURIComponent(url.username);
  if (!["postgres:", "postgresql:"].includes(url.protocol) || host !== EXPECTED_HOST ||
      database !== EXPECTED_DATABASE || role !== EXPECTED_ROLE ||
      !["require", "verify-ca", "verify-full"].includes(url.searchParams.get("sslmode") || "")) {
    throw new Error("Migration 144 target must be the approved isolated pke_acceptance database; Production is forbidden.");
  }

  const sql = await readFile(fileURLToPath(MIGRATION_PATH));
  const actualSha = createHash("sha256").update(sql).digest("hex");
  if (actualSha !== EXPECTED_SHA256) throw new Error("Migration 144 checksum mismatch; refusing to apply.");

  const client = new Client({ connectionString: rawUrl, ssl: { rejectUnauthorized: true }, connectionTimeoutMillis: 15000 });
  try {
    await client.connect();
    const identity = await client.query("SELECT current_database() AS db,current_user AS usr,session_user AS sess");
    if (identity.rows[0]?.db !== EXPECTED_DATABASE || identity.rows[0]?.usr !== EXPECTED_ROLE || identity.rows[0]?.sess !== EXPECTED_ROLE) {
      throw new Error("Migration 144 target identity proof failed.");
    }
    const prerequisites = await client.query(
      `SELECT
        to_regclass('public.users') IS NOT NULL AS users_exists,
        to_regclass('public.pm_appointments') IS NOT NULL AS appointments_exist,
        to_regclass('public.pm_appointment_events') IS NOT NULL AS events_exist,
        to_regprocedure('public.pke_admin_appoint_pm(uuid,text)') IS NOT NULL AS appointment_function_exists`,
    );
    const pre = prerequisites.rows[0];
    if (!pre.users_exists || !pre.appointments_exist || !pre.events_exist || !pre.appointment_function_exists) {
      throw new Error("Migration 144 prerequisites missing; apply approved PM appointment foundation first.");
    }

    await client.query(sql);
    const postflight = await client.query(
      `SELECT p.prosecdef AS security_definer,
              p.proconfig AS function_config,
              has_function_privilege('app_runtime_secure',p.oid,'EXECUTE') AS runtime_execute,
              has_function_privilege('public',p.oid,'EXECUTE') AS public_execute,
              pg_get_functiondef(p.oid) AS function_definition
         FROM pg_proc p WHERE p.oid='public.pke_admin_appoint_pm(uuid,text)'::regprocedure`,
    );
    if (postflight.rows.length !== 1) throw new Error("Migration 144 function missing after application.");
    const result = postflight.rows[0];
    const definition = String(result.function_definition);
    if (result.security_definer !== true ||
        !Array.isArray(result.function_config) ||
        !result.function_config.includes("search_path=pg_catalog, public") ||
        result.runtime_execute !== true || result.public_execute !== false ||
        definition.includes("v_user.role") ||
        !definition.includes("v_user.is_active") ||
        !definition.includes("v_user.neon_auth_user_id")) {
      throw new Error("Migration 144 postflight failed SECURITY DEFINER, search_path, ACL, or global-user eligibility verification.");
    }
    console.log("PKE_ACCEPTANCE_MIGRATION_144_PASS", JSON.stringify({
      database: EXPECTED_DATABASE, sha256: actualSha,
      security_definer: result.security_definer, function_config: result.function_config,
      runtime_execute: result.runtime_execute, public_execute: result.public_execute,
    }));
  } finally {
    await client.end().catch(() => undefined);
  }
}

main().catch(error => {
  console.error("PKE_ACCEPTANCE_MIGRATION_144_BLOCKED:", error?.message || "unknown error");
  process.exitCode = 1;
});
