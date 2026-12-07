import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import pg from "pg";
import { stripPlatformOwnedDefaultPrivileges } from "./pg-dump-filter.mjs";
import { validateSyntheticNamespace } from "./synthetic-namespace.mjs";

const { Pool } = pg;
const EXPECTED_HOST = "ep-odd-resonance-b3zb42fw.c-4.ap-southeast-1.aws.neon.tech";
const SOURCE_DATABASE = "neondb";
const TARGET_DATABASE = "pke_acceptance";
const OWNER_ROLE = "neondb_owner";

function parseTarget(raw, expectedDatabase, label) {
  if (!raw) throw new Error(label + " is required.");
  const url = new URL(raw);
  const host = url.hostname.replace(/-pooler(?=\.)/, "");
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  const username = decodeURIComponent(url.username);
  if (!["postgres:", "postgresql:"].includes(url.protocol)) throw new Error(label + " must be PostgreSQL.");
  if (host !== EXPECTED_HOST) throw new Error(label + " must use the approved Production branch endpoint.");
  if (database !== expectedDatabase) throw new Error(label + " must target " + expectedDatabase + ".");
  if (username !== OWNER_ROLE) throw new Error(label + " must use the controlled schema-owner role.");
  if (!["require", "verify-ca", "verify-full"].includes(url.searchParams.get("sslmode") || "")) {
    throw new Error(label + " must require TLS.");
  }
  return { url, database, host };
}

function run(command, args, input) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { shell: false, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
    const stdout = [];
    const stderr = [];
    child.stdout.on("data", (chunk) => stdout.push(chunk));
    child.stderr.on("data", (chunk) => stderr.push(chunk));
    child.once("error", reject);
    child.once("close", (code) => {
      if (code !== 0) return reject(new Error(command + " failed (" + code + "): " + Buffer.concat(stderr).toString("utf8").slice(-4000)));
      resolve(Buffer.concat(stdout));
    });
    if (input) child.stdin.end(input);
    else child.stdin.end();
  });
}

async function relationCount(pool, excludeFunderShareOverlay = false) {
  const result = await pool.query(`
    SELECT count(*)::int AS n
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname NOT IN ('pg_catalog','information_schema','neon_auth')
      AND n.nspname NOT LIKE 'pg_toast%'
      AND c.relkind IN ('r','p','v','m','f','S')
      AND (${excludeFunderShareOverlay ? "n.nspname <> 'public' OR c.relname <> 'project_funder_report_shares'" : "true"})
  `);
  return result.rows[0].n;
}

async function relationInventoryDigest(pool, excludeFunderShareOverlay = false) {
  const result = await pool.query(`
    SELECT n.nspname || '.' || c.relname || ':' || c.relkind::text AS identity
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname NOT IN ('pg_catalog','information_schema','neon_auth')
      AND n.nspname NOT LIKE 'pg_toast%'
      AND c.relkind IN ('r','p','v','m','f','S')
      AND (${excludeFunderShareOverlay ? "n.nspname <> 'public' OR c.relname <> 'project_funder_report_shares'" : "true"})
    ORDER BY identity
  `);
  return createHash("sha256").update(result.rows.map((row) => row.identity).join("\\n")).digest("hex");
}

function acceptanceOverlayFilter(table) {
  if (table === "public.permissions") return " WHERE code <> 'funder.view'";
  if (table === "public.pke_project_role_permission_allowlist") {
    return " WHERE NOT ((role_code='finance' AND permission_code='project.view') OR (role_code='accounting' AND permission_code='project.view') OR (role_code='funder' AND permission_code IN ('project.view','funder.view')))";
  }
  return "";
}

async function tableDigest(pool, table) {
  const result = await pool.query("SELECT * FROM " + table + acceptanceOverlayFilter(table));
  const canonicalRows = result.rows.map((row) => JSON.stringify(row)).sort();
  return createHash("sha256").update(canonicalRows.join("\\n")).digest("hex");
}

async function tableCount(pool, table) {
  const result = await pool.query("SELECT count(*)::int AS n FROM " + table + acceptanceOverlayFilter(table));
  return result.rows[0].n;
}

async function main() {
  const sourceRaw = process.env.PKE_ACCEPTANCE_SOURCE_DATABASE_URL;
  const targetRaw = process.env.PKE_ACCEPTANCE_OWNER_DATABASE_URL;
  const source = parseTarget(sourceRaw, SOURCE_DATABASE, "PKE_ACCEPTANCE_SOURCE_DATABASE_URL");
  const target = parseTarget(targetRaw, TARGET_DATABASE, "PKE_ACCEPTANCE_OWNER_DATABASE_URL");
  if (source.host !== target.host) throw new Error("Source and target must be the same approved Neon branch.");
  const sourcePool = new Pool({ connectionString: sourceRaw, max: 1, ssl: { rejectUnauthorized: true } });
  const targetPool = new Pool({ connectionString: targetRaw, max: 1, ssl: { rejectUnauthorized: true } });
  try {
    const identity = await Promise.all([
      sourcePool.query("SELECT current_database() AS db, current_user AS usr, rolsuper, rolbypassrls FROM pg_roles WHERE rolname=current_user"),
      targetPool.query("SELECT current_database() AS db, current_user AS usr, rolsuper, rolbypassrls FROM pg_roles WHERE rolname=current_user"),
    ]);
    for (const [i, expected] of [[0, SOURCE_DATABASE], [1, TARGET_DATABASE]]) {
      const row = identity[i].rows[0];
      if (!row || row.db !== expected || row.usr !== OWNER_ROLE || row.rolsuper || !row.rolbypassrls) {
        throw new Error("Schema provisioning identity proof failed for " + expected + " (owner must be non-superuser with explicit controlled BYPASSRLS).");
      }
    }
    const existing = await relationCount(targetPool, true);
    const sourceRelations = await relationCount(sourcePool);
    if (sourceRelations < 100) throw new Error("Source schema inventory is unexpectedly small; refusing an incomplete export.");

    // pg_dump restore is atomic. A non-empty target is accepted only when its
    // complete relation inventory exactly matches the source; then resume the
    // idempotent data/config/fixture steps without dropping or resetting anything.
    if (existing === 0) {
      const dump = await run("pg_dump", [
      "--schema-only",
      "--no-owner",
      "--no-comments",
      "--exclude-schema=neon_auth",
      "--format=plain",
      "--no-password",
      sourceRaw,
    ]);
      if (!dump.length) throw new Error("Schema-only export returned no SQL.");
      const filteredDump = stripPlatformOwnedDefaultPrivileges(dump.toString("utf8"));
      console.log("Excluded Neon platform-owned default ACL statements:", filteredDump.removed);
      await run("psql", [
        "--no-psqlrc",
        "--set", "ON_ERROR_STOP=1",
        "--single-transaction",
        "--no-password",
        targetRaw,
      ], Buffer.from(filteredDump.sql, "utf8"));
    } else if (existing !== sourceRelations ||
        await relationInventoryDigest(targetPool, true) !== await relationInventoryDigest(sourcePool)) {
      throw new Error("Acceptance target schema inventory differs from the approved source; refusing destructive recovery.");
    }

    // Only platform permission/catalog configuration is copied. No users,
    // Projects, buyers, suppliers, inventory, shipments, finance, documents,
    // audit history, or other operational business rows are exported.
    const referenceTables = [
      "public.role_catalog",
      "public.permissions",
      "public.pke_project_role_policy",
      "public.pke_project_role_permission_allowlist",
    ];
    await targetPool.query("BEGIN");
    try {
      for (const table of referenceTables) {
        const sourceRows = await sourcePool.query("SELECT * FROM " + table);
        if (sourceRows.rows.length === 0) continue;
      const columns = Object.keys(sourceRows.rows[0]);
      const quotedColumns = columns.map((column) => '"' + column.replace(/"/g, '""') + '"').join(",");
      const values = [];
      const rowPlaceholders = sourceRows.rows.map((row, rowIndex) => {
        const placeholders = columns.map((column, columnIndex) => {
          values.push(row[column]);
          return "$" + (rowIndex * columns.length + columnIndex + 1);
        });
        return "(" + placeholders.join(",") + ")";
      });
      // One bounded multi-row INSERT per reference table avoids hundreds of
      // serial Neon round-trips while retaining conflict-safe idempotency.
      await targetPool.query(
        "INSERT INTO " + table + " (" + quotedColumns + ") VALUES " + rowPlaceholders.join(",") + " ON CONFLICT DO NOTHING",
        values,
      );
      }
      await targetPool.query("COMMIT");
    } catch (error) {
      await targetPool.query("ROLLBACK");
      throw error;
    }
    // Apply the historical Project-context/Funder report-share migration only to
    // the isolated acceptance database. Production has not received this migration.
    // The relation inventory comparator explicitly excludes this one additive overlay.
    const funderShareOverlay = readFileSync(new URL("../../migrations/056_project_context_and_funder_report_shares.sql", import.meta.url), "utf8");
    await targetPool.query(funderShareOverlay);

    // Migration 125 grants only SELECT on the canonical allowlist to runtime.
    // It is also applied only to pke_acceptance; Production remains unchanged.
    const roleAllowlistOverlay = readFileSync(new URL("../../migrations/125_project_role_permission_allowlist_runtime_read.sql", import.meta.url), "utf8");
    await targetPool.query(roleAllowlistOverlay);

    const referenceCounts = {};
    for (const table of referenceTables) {
      const sourceCount = await tableCount(sourcePool, table);
      const targetCount = await tableCount(targetPool, table);
      referenceCounts[table] = { source: sourceCount, target: targetCount };
      if (sourceCount !== targetCount ||
          await tableDigest(sourcePool, table) !== await tableDigest(targetPool, table)) {
        throw new Error("Platform reference/config data content mismatch for " + table + ".");
      }
    }

    const sdProjectId = "d0000000-0000-4000-8000-000000000002";
    const sdScenario = await sourcePool.query(
      `SELECT id,project_id,scenario_code,scenario_name,product_code,graph,source_evidence,assumptions,
              simulation_only,scenario_status,created_at,updated_at
       FROM public.p17b_logistics_simulation_scenarios
       WHERE project_id=$1::uuid AND scenario_code='SD-176-ALL-MODULES'
         AND simulation_only IS TRUE AND scenario_status='simulation'`,
      [sdProjectId],
    );
    if (sdScenario.rowCount !== 1) throw new Error("The approved SD-176 synthetic scenario must exist exactly once in the source catalog.");
    const existingProject = await targetPool.query(
      "SELECT name,description,status::text AS status,settlement_unit,target_quantity,is_active FROM public.projects WHERE id=$1::uuid",
      [sdProjectId],
    );
    if (existingProject.rowCount === 0) {
      await targetPool.query(
        `INSERT INTO public.projects (id,name,description,status,settlement_unit,target_quantity,is_active)
         VALUES ($1::uuid,'SD-ACCEPTANCE-PROJECT','SD-only acceptance fixture','draft'::public.project_status,'MT',250,true)`,
        [sdProjectId],
      );
    } else {
      const row = existingProject.rows[0];
      if (row.name !== "SD-ACCEPTANCE-PROJECT" || row.description !== "SD-only acceptance fixture" || row.status !== "draft" || row.settlement_unit !== "MT" || Number(row.target_quantity) !== 250 || row.is_active !== true) {
        throw new Error("Existing SD acceptance Project fixture does not match the approved fixture contract.");
      }
    }
    const scenario = sdScenario.rows[0];
    validateSyntheticNamespace({
      scenario_code: scenario.scenario_code,
      scenario_name: scenario.scenario_name,
      product_code: scenario.product_code,
      graph: scenario.graph,
      source_evidence: scenario.source_evidence,
      assumptions: scenario.assumptions,
    });
    const existingScenario = await targetPool.query(
      "SELECT id,project_id,scenario_code,scenario_name,product_code,graph,source_evidence,assumptions,simulation_only,scenario_status,created_at,updated_at FROM public.p17b_logistics_simulation_scenarios WHERE id=$1::uuid",
      [scenario.id],
    );
    if (existingScenario.rowCount === 0) {
      await targetPool.query(
        `INSERT INTO public.p17b_logistics_simulation_scenarios
          (id,project_id,scenario_code,scenario_name,product_code,graph,source_evidence,assumptions,
           simulation_only,scenario_status,created_by,updated_by,created_at,updated_at)
         VALUES ($1::uuid,$2::uuid,$3,$4,$5,$6::jsonb,$7::jsonb,$8::jsonb,$9,$10,NULL,NULL,$11,$12)`,
        [scenario.id, scenario.project_id, scenario.scenario_code, scenario.scenario_name, scenario.product_code,
         JSON.stringify(scenario.graph), JSON.stringify(scenario.source_evidence), JSON.stringify(scenario.assumptions),
         scenario.simulation_only, scenario.scenario_status, scenario.created_at, scenario.updated_at],
      );
    } else if (existingScenario.rows[0].project_id !== sdProjectId ||
        existingScenario.rows[0].scenario_code !== "SD-176-ALL-MODULES" ||
        existingScenario.rows[0].scenario_name !== scenario.scenario_name ||
        existingScenario.rows[0].product_code !== scenario.product_code ||
        JSON.stringify(existingScenario.rows[0].graph) !== JSON.stringify(scenario.graph) ||
        JSON.stringify(existingScenario.rows[0].source_evidence) !== JSON.stringify(scenario.source_evidence) ||
        JSON.stringify(existingScenario.rows[0].assumptions) !== JSON.stringify(scenario.assumptions) ||
        existingScenario.rows[0].simulation_only !== true ||
        existingScenario.rows[0].scenario_status !== "simulation") {
      throw new Error("Existing SD-176 scenario fixture does not match the approved fixture contract.");
    }

    const targetRelations = await relationCount(targetPool, true);
    const targetCounts = await targetPool.query(`
      SELECT
        (SELECT count(*)::int FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog','information_schema','neon_auth')) AS tables_and_views,
        (SELECT count(*)::int FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema','neon_auth')) AS functions,
        (SELECT count(*)::int FROM pg_policies WHERE schemaname NOT IN ('pg_catalog','information_schema','neon_auth')) AS policies,
        (SELECT count(*)::int FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT IN ('pg_catalog','information_schema','neon_auth') AND NOT t.tgisinternal) AS triggers
    `);
    if (targetRelations !== sourceRelations ||
        await relationInventoryDigest(targetPool) !== await relationInventoryDigest(sourcePool)) {
      throw new Error("Schema verification failed: target relation inventory does not exactly match source.");
    }
    console.log(JSON.stringify({
      status: "SCHEMA_ONLY_PROVISIONED",
      sourceDatabase: SOURCE_DATABASE,
      targetDatabase: TARGET_DATABASE,
      sourceRelations,
      targetRelations,
      schemaObjects: targetCounts.rows[0],
      platformReferenceConfig: referenceCounts,
      syntheticAcceptanceFixtures: { projects: 1, scenarios: 1, scenarioCode: "SD-176-ALL-MODULES" },
      operationalBusinessRowsCopied: 0,
      acceptanceOverlays: ["056_project_context_and_funder_report_shares.sql", "125_project_role_permission_allowlist_runtime_read.sql"],
      excludedSchema: "neon_auth",
    }, null, 2));
  } finally {
    await Promise.all([sourcePool.end(), targetPool.end()]);
  }
}

main().catch((error) => {
  console.error("ACCEPTANCE_SCHEMA_PROVISION_BLOCKED:", error?.message || "unknown error");
  process.exitCode = 1;
});
