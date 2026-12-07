import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import pg from "pg";

const { Pool } = pg;
const EXPECTED_HOST = "ep-odd-resonance-b3zb42fw.c-4.ap-southeast-1.aws.neon.tech";
const MIGRATIONS = [
  { number: 127, file: "127_canonical_permission_catalog_completion.sql", sha256: "1bfc74c0517f9ed4ee4930aafc16e40bc1d4017593d86d4f5ff00a06e839e361" },
  { number: 128, file: "128_canonical_role_permission_allowlist_alignment.sql", sha256: "b9f2b2f91a97aa6488210cc958888368f9194340fd2dec3469242b672cba834f" },
];

function validateAcceptanceUrl(raw) {
  if (!raw) throw new Error("PKE_ACCEPTANCE_OWNER_DATABASE_URL is required.");
  const url = new URL(raw);
  const host = url.hostname.replace(/-pooler(?=\.)/, "");
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
      host !== EXPECTED_HOST ||
      decodeURIComponent(url.pathname.replace(/^\//, "")) !== "pke_acceptance" ||
      decodeURIComponent(url.username) !== "neondb_owner" ||
      !["require", "verify-ca", "verify-full"].includes(url.searchParams.get("sslmode") || "")) {
    throw new Error("Migrations 127/128 are restricted to pke_acceptance on the existing Neon branch, neondb_owner and TLS.");
  }
}

async function main() {
  const connectionString = process.env.PKE_ACCEPTANCE_OWNER_DATABASE_URL;
  validateAcceptanceUrl(connectionString);
  const pool = new Pool({ connectionString, max: 1, ssl: { rejectUnauthorized: true } });
  const client = await pool.connect();
  try {
    const identity = await client.query("SELECT current_database() AS db,current_user AS usr");
    if (identity.rows[0]?.db !== "pke_acceptance" || identity.rows[0]?.usr !== "neondb_owner") {
      throw new Error("Acceptance database identity proof failed.");
    }
    for (const migration of MIGRATIONS) {
      const sql = fs.readFileSync(path.join(process.cwd(), "migrations", migration.file), "utf8");
      const actualSha = crypto.createHash("sha256").update(sql).digest("hex");
      if (actualSha !== migration.sha256) throw new Error("Migration " + migration.number + " SHA-256 mismatch.");
      await client.query(sql);
      console.log(JSON.stringify({ migration: migration.number, status: "APPLIED_TO_PKE_ACCEPTANCE", sha256: actualSha }));
    }
    const verification = await client.query(
      "SELECT " +
      "(SELECT count(*)::int FROM public.permissions WHERE code IN (" +
      "'dispatch.view','dispatch.create','dispatch.update','dispatch.manage','audit.finding.respond','hse.action.respond'," +
      "'port.view','port.depth.view','voyage.view','warehouse.view','regulatory.rule.view')) AS representative_permissions, " +
      "(SELECT count(*)::int FROM public.pke_project_role_permission_allowlist) AS allowlist_rows, " +
      "(SELECT count(*)::int FROM public.pke_project_role_policy WHERE canonical_role_code <> 'platform_admin') AS non_platform_roles"
    );
    if (verification.rows[0].representative_permissions !== 11 ||
        verification.rows[0].allowlist_rows < 408 ||
        verification.rows[0].non_platform_roles !== 40) {
      throw new Error("Migration 127/128 acceptance verification did not meet expected catalogue coverage.");
    }
    console.log(JSON.stringify({
      status: "ACCEPTANCE_PERMISSION_CATALOG_READY",
      database: "pke_acceptance",
      ...verification.rows[0],
      productionDatabaseChanged: false
    }, null, 2));
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("ACCEPTANCE_PERMISSION_CATALOG_BLOCKED:", error?.message || "unknown error");
  process.exitCode = 1;
});
