import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import pg from "pg";

const { Pool } = pg;
const EXPECTED_HOST = "ep-odd-resonance-b3zb42fw.c-4.ap-southeast-1.aws.neon.tech";
const EXPECTED_SHA256 = "51a6d7cd75baa1d6b18fb38c1257d883ef9c9b3d83a62c22025bc079e0ea8a98";

function validateAcceptanceUrl(raw) {
  if (!raw) throw new Error("PKE_ACCEPTANCE_OWNER_DATABASE_URL is required.");
  const url = new URL(raw);
  const host = url.hostname.replace(/-pooler(?=\\.)/, "");
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
      host !== EXPECTED_HOST ||
      decodeURIComponent(url.pathname.replace(/^\\//, "")) !== "pke_acceptance" ||
      decodeURIComponent(url.username) !== "neondb_owner" ||
      !["require", "verify-ca", "verify-full"].includes(url.searchParams.get("sslmode") || "")) {
    throw new Error("Migration 126 target must be the approved pke_acceptance database on the existing branch using neondb_owner and TLS.");
  }
}

async function main() {
  const connectionString = process.env.PKE_ACCEPTANCE_OWNER_DATABASE_URL;
  validateAcceptanceUrl(connectionString);
  const sqlPath = path.join(process.cwd(), "migrations", "126_warehouse_receipt_idempotency.sql");
  const sql = fs.readFileSync(sqlPath, "utf8");
  const actualSha = crypto.createHash("sha256").update(sql).digest("hex");
  if (actualSha !== EXPECTED_SHA256) throw new Error("Migration 126 SHA-256 mismatch; refusing acceptance schema change.");

  const pool = new Pool({ connectionString, max: 1, ssl: { rejectUnauthorized: true } });
  const client = await pool.connect();
  try {
    const identity = await client.query("SELECT current_database() AS db,current_user AS usr");
    if (identity.rows[0]?.db !== "pke_acceptance" || identity.rows[0]?.usr !== "neondb_owner") {
      throw new Error("Migration 126 database identity proof failed.");
    }
    const duplicateKeys = await client.query(
      "SELECT project_id,idempotency_key,count(*)::int AS n FROM public.warehouse_receipts WHERE idempotency_key IS NOT NULL GROUP BY project_id,idempotency_key HAVING count(*)>1"
    ).catch((error) => {
      if (error?.code === "42703") return { rows: [] };
      throw error;
    });
    if (duplicateKeys.rows.length) throw new Error("Duplicate receipt idempotency keys exist; refusing migration.");
    await client.query(sql);
    const verification = await client.query(
      "SELECT " +
      "EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='warehouse_receipts' AND column_name='idempotency_key') AS column_ready, " +
      "EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.warehouse_receipts'::regclass AND conname='warehouse_receipts_idempotency_key_length' AND convalidated) AS constraint_ready, " +
      "EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname='public' AND tablename='warehouse_receipts' AND indexname='warehouse_receipts_project_idempotency_key_uq') AS index_ready, " +
      "EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='public.warehouse_receipts'::regclass AND tgname='trg_pke_warehouse_receipt_idempotency' AND NOT tgisinternal) AS trigger_ready, " +
      "EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='warehouse_receipts' AND policyname='pke_warehouse_receipts_select_own') AS policy_ready"
    );
    const row = verification.rows[0];
    if (!row || Object.values(row).some((value) => value !== true)) {
      throw new Error("Migration 126 post-apply verification failed.");
    }
    console.log(JSON.stringify({
      status: "ACCEPTANCE_MIGRATION_126_APPLIED",
      database: "pke_acceptance",
      migrationSha256: actualSha,
      verified: row,
      productionDatabaseChanged: false
    }, null, 2));
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("ACCEPTANCE_MIGRATION_126_BLOCKED:", error?.message || "unknown error");
  process.exitCode = 1;
});
