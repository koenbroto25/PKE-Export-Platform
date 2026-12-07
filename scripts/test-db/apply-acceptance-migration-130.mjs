import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import pg from "pg";

const { Pool } = pg;
const EXPECTED_HOST = "ep-odd-resonance-b3zb42fw.c-4.ap-southeast-1.aws.neon.tech";
const EXPECTED_SHA256 = "b04d2b3f386c4db43aef51033932c08292cc56f240c48ffc1dfa2d25203dd30c";

function validateAcceptanceUrl(raw) {
  if (!raw) throw new Error("PKE_ACCEPTANCE_OWNER_DATABASE_URL is required.");
  const url = new URL(raw);
  const host = url.hostname.replace(/-pooler(?=\\.)/, "");
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
      host !== EXPECTED_HOST ||
      decodeURIComponent(url.pathname.replace(/^\\//, "")) !== "pke_acceptance" ||
      decodeURIComponent(url.username) !== "neondb_owner" ||
      !["require", "verify-ca", "verify-full"].includes(url.searchParams.get("sslmode") || "")) {
    throw new Error("Migration 130 is restricted to pke_acceptance on the existing Neon branch, neondb_owner and TLS.");
  }
}

async function main() {
  const connectionString = process.env.PKE_ACCEPTANCE_OWNER_DATABASE_URL;
  validateAcceptanceUrl(connectionString);
  const sql = fs.readFileSync(path.join(process.cwd(), "migrations", "130_truck_trip_driver_assignment_rls.sql"), "utf8");
  const actualSha = crypto.createHash("sha256").update(sql).digest("hex");
  if (actualSha !== EXPECTED_SHA256) throw new Error("Migration 130 SHA-256 mismatch.");

  const pool = new Pool({ connectionString, max: 1, ssl: { rejectUnauthorized: true } });
  const client = await pool.connect();
  try {
    const identity = await client.query("SELECT current_database() AS db,current_user AS usr");
    if (identity.rows[0]?.db !== "pke_acceptance" || identity.rows[0]?.usr !== "neondb_owner") {
      throw new Error("Migration 130 database identity proof failed.");
    }
    await client.query(sql);
    const verification = await client.query(`
      SELECT
        EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='truck_trips' AND column_name='driver_user_id') AS column_ready,
        EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='truck_trips' AND policyname='pke_truck_trips_driver_select' AND cmd='SELECT' AND roles @> ARRAY['app_runtime_secure']::name[]) AS policy_ready,
        EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.truck_trips'::regclass AND tgname='pke_truck_trip_driver_assignment_guard' AND NOT tgisinternal) AS trigger_ready,
        has_function_privilege('app_runtime_secure','public.pke_is_active_project_role_member(uuid,uuid,text)','EXECUTE') AS helper_ready
    `);
    if (Object.values(verification.rows[0] || {}).some((value) => value !== true)) {
      throw new Error("Migration 130 post-apply verification failed.");
    }
    console.log(JSON.stringify({
      status: "ACCEPTANCE_MIGRATION_130_APPLIED",
      database: "pke_acceptance",
      migrationSha256: actualSha,
      verification: verification.rows[0],
      productionDatabaseChanged: false
    }, null, 2));
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("ACCEPTANCE_MIGRATION_130_BLOCKED:", error?.message || "unknown error");
  process.exitCode = 1;
});
