import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import pg from "pg";

const { Pool } = pg;
const EXPECTED_HOST = "ep-odd-resonance-b3zb42fw.c-4.ap-southeast-1.aws.neon.tech";
const EXPECTED_SHA256 = "b9e655ec4fa9bcb7452c9690ecc9aa9d28aad86c87ad024857a1d5509e8495c0";

function validateAcceptanceUrl(raw) {
  if (!raw) throw new Error("PKE_ACCEPTANCE_OWNER_DATABASE_URL is required.");
  const url = new URL(raw);
  const host = url.hostname.replace(/-pooler(?=\.)/, "");
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
      host !== EXPECTED_HOST ||
      decodeURIComponent(url.pathname.replace(/^\//, "")) !== "pke_acceptance" ||
      decodeURIComponent(url.username) !== "neondb_owner" ||
      !["require", "verify-ca", "verify-full"].includes(url.searchParams.get("sslmode") || "")) {
    throw new Error("Migration 129 is restricted to pke_acceptance on the existing Neon branch, neondb_owner and TLS.");
  }
}

async function main() {
  const connectionString = process.env.PKE_ACCEPTANCE_OWNER_DATABASE_URL;
  validateAcceptanceUrl(connectionString);
  const sql = fs.readFileSync(path.join(process.cwd(), "migrations", "129_tracking_event_creator_read_policy.sql"), "utf8");
  const actualSha = crypto.createHash("sha256").update(sql).digest("hex");
  if (actualSha !== EXPECTED_SHA256) throw new Error("Migration 129 SHA-256 mismatch.");

  const pool = new Pool({ connectionString, max: 1, ssl: { rejectUnauthorized: true } });
  const client = await pool.connect();
  try {
    const identity = await client.query("SELECT current_database() AS db,current_user AS usr");
    if (identity.rows[0]?.db !== "pke_acceptance" || identity.rows[0]?.usr !== "neondb_owner") {
      throw new Error("Migration 129 database identity proof failed.");
    }
    await client.query(sql);
    const verification = await client.query(
      "SELECT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='tracking_events' AND policyname='pke_tracking_events_select_own' AND cmd='SELECT' AND roles @> ARRAY['app_runtime_secure']::name[]) AS policy_ready"
    );
    if (verification.rows[0]?.policy_ready !== true) throw new Error("Migration 129 post-apply policy verification failed.");
    console.log(JSON.stringify({
      status: "ACCEPTANCE_MIGRATION_129_APPLIED",
      database: "pke_acceptance",
      migrationSha256: actualSha,
      policyReady: true,
      productionDatabaseChanged: false
    }, null, 2));
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("ACCEPTANCE_MIGRATION_129_BLOCKED:", error?.message || "unknown error");
  process.exitCode = 1;
});
