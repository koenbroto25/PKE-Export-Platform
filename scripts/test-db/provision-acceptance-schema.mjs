import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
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

async function relationCount(pool) {
  const result = await pool.query(`
    SELECT count(*)::int AS n
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname NOT IN ('pg_catalog','information_schema','neon_auth')
      AND n.nspname NOT LIKE 'pg_toast%'
      AND c.relkind IN ('r','p','v','m','f','S')
      AND true
  `);
  return result.rows[0].n;
}

async function relationInventoryDigest(pool) {
  const result = await pool.query(`
    SELECT n.nspname || '.' || c.relname || ':' || c.relkind::text AS identity
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname NOT IN ('pg_catalog','information_schema','neon_auth')
      AND n.nspname NOT LIKE 'pg_toast%'
      AND c.relkind IN ('r','p','v','m','f','S')
      AND true
    ORDER BY identity
  `);
  return createHash("sha256").update(result.rows.map((row) => row.identity).join("\\n")).digest("hex");
}

async function tableDigest(pool, table) {
  const result = await pool.query("SELECT * FROM " + table);
  const canonicalRows = result.rows.map((row) => JSON.stringify(row)).sort();
  return createHash("sha256").update(canonicalRows.join("\\n")).digest("hex");
}

async function tableCount(pool, table) {
  const result = await pool.query("SELECT count(*)::int AS n FROM " + table);
  return result.rows[0].n;
}

function readPermissionMigrationOverlay() {
  const sql = readFileSync(new URL("../../migrations/127_canonical_permission_catalog_completion.sql", import.meta.url), "utf8");
  const rows = [...sql.matchAll(/\('([^']+)',\s*'([^']+)',\s*'([^']+)',true\)/g)];
  return new Map(rows.map((row) => [row[2], { name: row[1], code: row[2], description: row[3], is_active: true }]));
}

function readRoleAllowlistMigrationOverlay() {
  const sql = readFileSync(new URL("../../migrations/128_canonical_role_permission_allowlist_alignment.sql", import.meta.url), "utf8");
  const rows = [...sql.matchAll(/\('([^']+)',\s*'([^']+)'\)/g)];
  return new Set(rows.map((row) => row[1] + "|" + row[2]));
}

function rowsEqual(left, right) {
  if (!left || !right) return false;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every((key) => {
    const a = left[key] instanceof Date ? left[key].toISOString() : left[key];
    const b = right[key] instanceof Date ? right[key].toISOString() : right[key];
    return JSON.stringify(a) === JSON.stringify(b);
  });
}

async function verifyReferenceTable(sourcePool, targetPool, table) {
  const sourceRows = (await sourcePool.query("SELECT * FROM " + table)).rows;
  const targetRows = (await targetPool.query("SELECT * FROM " + table)).rows;
  if (table === "public.permissions") {
    const sourceByCode = new Map(sourceRows.map((row) => [row.code, row]));
    const targetByCode = new Map(targetRows.map((row) => [row.code, row]));
    for (const row of sourceRows) {
      if (!rowsEqual(row, targetByCode.get(row.code))) {
        throw new Error("Production permission reference row mismatch for " + row.code + ".");
      }
    }
    const expected = readPermissionMigrationOverlay();
    const extras = targetRows.filter((row) => !sourceByCode.has(row.code));
    for (const row of extras) {
      const approved = expected.get(row.code);
      if (!approved || row.name !== approved.name || row.description !== approved.description || row.is_active !== true) {
        throw new Error("Unapproved acceptance-only permission overlay detected for " + row.code + ".");
      }
    }
    return { source: sourceRows.length, target: targetRows.length, approvedAcceptanceOverlay: extras.length };
  }
  if (table === "public.pke_project_role_permission_allowlist") {
    const sourceByPair = new Map(sourceRows.map((row) => [row.role_code + "|" + row.permission_code, row]));
    const targetByPair = new Map(targetRows.map((row) => [row.role_code + "|" + row.permission_code, row]));
    for (const [pair, row] of sourceByPair) {
      if (!rowsEqual(row, targetByPair.get(pair))) {
        throw new Error("Production role allowlist reference row mismatch for " + pair + ".");
      }
    }
    const expectedPairs = readRoleAllowlistMigrationOverlay();
    const policies = (await targetPool.query("SELECT role_code,canonical_role_code FROM public.pke_project_role_policy")).rows;
    const canonicalByRole = new Map(policies.map((row) => [row.role_code, row.canonical_role_code]));
    const extras = targetRows.filter((row) => !sourceByPair.has(row.role_code + "|" + row.permission_code));
    for (const row of extras) {
      const canonicalRole = canonicalByRole.get(row.role_code);
      if (!canonicalRole || !expectedPairs.has(canonicalRole + "|" + row.permission_code)) {
        throw new Error("Unapproved acceptance-only role permission allowlist overlay detected for " + row.role_code + "|" + row.permission_code + ".");
      }
    }
    return { source: sourceRows.length, target: targetRows.length, approvedAcceptanceOverlay: extras.length };
  }
  if (sourceRows.length !== targetRows.length || await tableDigest(sourcePool, table) !== await tableDigest(targetPool, table)) {
    throw new Error("Platform reference/config data content mismatch for " + table + ".");
  }
  return { source: sourceRows.length, target: targetRows.length, approvedAcceptanceOverlay: 0 };
}

async function reconcileFunderPermissionIdentity(sourcePool, targetPool) {
  const source = await sourcePool.query("SELECT id FROM public.permissions WHERE code='funder.view'");
  const target = await targetPool.query("SELECT id FROM public.permissions WHERE code='funder.view'");
  if (source.rowCount !== 1 || target.rowCount !== 1) return;
  const sourceId = source.rows[0].id;
  const targetId = target.rows[0].id;
  if (sourceId === targetId) return;

  const references = await targetPool.query(`
    SELECT quote_ident(ns.nspname) || '.' || quote_ident(rel.relname) AS relation_name,
           quote_ident(att.attname) AS column_name
    FROM pg_constraint fk
    JOIN pg_class rel ON rel.oid=fk.conrelid
    JOIN pg_namespace ns ON ns.oid=rel.relnamespace
    JOIN unnest(fk.conkey) WITH ORDINALITY local_key(attnum, ord) ON true
    JOIN unnest(fk.confkey) WITH ORDINALITY referenced_key(attnum, ord) USING (ord)
    JOIN pg_attribute att ON att.attrelid=rel.oid AND att.attnum=local_key.attnum
    JOIN pg_attribute referenced_att ON referenced_att.attrelid=fk.confrelid AND referenced_att.attnum=referenced_key.attnum
    WHERE fk.contype='f'
      AND fk.confrelid='public.permissions'::regclass
      AND referenced_att.attname='id'
  `);

  await targetPool.query("BEGIN");
  try {
    for (const reference of references.rows) {
      await targetPool.query(
        "UPDATE " + reference.relation_name + " SET " + reference.column_name + "=$1 WHERE " + reference.column_name + "=$2",
        [sourceId, targetId],
      );
    }
    await targetPool.query(
      "UPDATE public.permissions SET id=$1 WHERE id=$2 AND code='funder.view'",
      [sourceId, targetId],
    );
    await targetPool.query("COMMIT");
  } catch (error) {
    await targetPool.query("ROLLBACK");
    throw error;
  }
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
    const existing = await relationCount(targetPool);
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
        await relationInventoryDigest(targetPool) !== await relationInventoryDigest(sourcePool)) {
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
    // Reconcile the isolated legacy overlay's generated funder.view UUID to the
    // exact Production UUID, updating only FK references inside pke_acceptance.
    await reconcileFunderPermissionIdentity(sourcePool, targetPool);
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
      // One bounded multi-row upsert per reference table reconciles the Production
      // baseline. Approved Migration 127/128 overlays are verified as exact, additive
      // acceptance-only supersets below; arbitrary reference/config drift still fails closed.
      let conflictClause = "ON CONFLICT DO NOTHING";
      if (table === "public.permissions") {
        conflictClause = "ON CONFLICT (code) DO UPDATE SET id=EXCLUDED.id,name=EXCLUDED.name,description=EXCLUDED.description,is_active=EXCLUDED.is_active,created_at=EXCLUDED.created_at,updated_at=EXCLUDED.updated_at";
      } else if (table === "public.pke_project_role_permission_allowlist") {
        conflictClause = "ON CONFLICT (role_code,permission_code) DO UPDATE SET created_at=EXCLUDED.created_at";
      }
      await targetPool.query(
        "INSERT INTO " + table + " (" + quotedColumns + ") VALUES " + rowPlaceholders.join(",") + " " + conflictClause,
        values,
      );
      }
      await targetPool.query("COMMIT");
    } catch (error) {
      await targetPool.query("ROLLBACK");
      throw error;
    }
    // Production already contains M056 and M125. The schema-only dump carries
    // their table, RLS policies, function, trigger and ACLs; reference rows above
    // are copied/upserted from the same approved Production source. Do not replay
    // M056 here because its permission UPSERT intentionally changes updated_at.

    const referenceCounts = {};
    for (const table of referenceTables) {
      referenceCounts[table] = await verifyReferenceTable(sourcePool, targetPool, table);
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

    const targetRelations = await relationCount(targetPool);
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
      acceptanceOverlays: [],
      sourceAppliedMigrations: ["056_project_context_and_funder_report_shares.sql", "125_project_role_permission_allowlist_runtime_read.sql"],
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
