import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import pg from "pg";

const { Pool } = pg;
const EXPECTED_HOST = "ep-odd-resonance-b3zb42fw.c-4.ap-southeast-1.aws.neon.tech";
const EXPECTED_SHA256 = "7312c51c99c1054f50713eb098f05c0cdbbdb79bb8f56070a0d37293b004892d";

function validateAcceptanceUrl(raw) {
  if (!raw) throw new Error("PKE_ACCEPTANCE_OWNER_DATABASE_URL is required.");
  const url = new URL(raw);
  const host = url.hostname.replace(/-pooler(?=\.)/, "");
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
      host !== EXPECTED_HOST ||
      decodeURIComponent(url.pathname.replace(/^\//, "")) !== "pke_acceptance" ||
      decodeURIComponent(url.username) !== "neondb_owner" ||
      !["require", "verify-ca", "verify-full"].includes(url.searchParams.get("sslmode") || "")) {
    throw new Error("Migration 131 is restricted to pke_acceptance on the existing Neon branch, neondb_owner and TLS.");
  }
}

async function main() {
  const connectionString = process.env.PKE_ACCEPTANCE_OWNER_DATABASE_URL;
  validateAcceptanceUrl(connectionString);
  const sql = fs.readFileSync(path.join(process.cwd(), "migrations", "131_field_capture_operational_write_rls_alignment.sql"), "utf8");
  const actualSha = crypto.createHash("sha256").update(sql).digest("hex");
  if (actualSha !== EXPECTED_SHA256) throw new Error("Migration 131 SHA-256 mismatch.");

  const pool = new Pool({ connectionString, max: 1, ssl: { rejectUnauthorized: true } });
  const client = await pool.connect();
  try {
    const identity = await client.query("SELECT current_database() AS db,current_user AS usr");
    if (identity.rows[0]?.db !== "pke_acceptance" || identity.rows[0]?.usr !== "neondb_owner") {
      throw new Error("Migration 131 database identity proof failed.");
    }
    await client.query(sql);
    const verification = await client.query(`
      SELECT
        EXISTS (
          SELECT 1 FROM pg_catalog.pg_policies
           WHERE schemaname='public'
             AND tablename='project_field_capture_submissions'
             AND policyname='project_field_capture_insert'
             AND cmd='INSERT'
             AND roles @> ARRAY['app_runtime_secure']::name[]
             AND position('project.tasks.update' in with_check)>0
             AND position('logistics.update' in with_check)>0
             AND position('operations.update' in with_check)>0
             AND position('record_truck_trips' in with_check)>0
             AND position('verify_checkpoints' in with_check)>0
             AND position('pke_user_has_active_project_role' in with_check)>0
        ) AS policy_ready,
        has_table_privilege('app_runtime_secure','public.project_field_capture_submissions','INSERT') AS insert_grant
    `);
    if (verification.rows[0]?.policy_ready !== true || verification.rows[0]?.insert_grant !== true) {
      throw new Error("Migration 131 post-apply verification failed.");
    }
    console.log(JSON.stringify({
      status: "ACCEPTANCE_MIGRATION_131_APPLIED",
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
  console.error("ACCEPTANCE_MIGRATION_131_BLOCKED:", error?.message || "unknown error");
  process.exitCode = 1;
});
