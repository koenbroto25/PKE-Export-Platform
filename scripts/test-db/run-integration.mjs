// REVISION 4 — Single-branch Production integration runner with a narrow isolated CI exception.
// Non-CI mode: ONLY the mandated single Production Neon target is accepted.
// CI exception: CI=true + NODE_ENV=test + validated LOCAL_TEST_DATABASE_URL on 127.0.0.1:5432,
// database pke_ci_test, runtime app_runtime_secure. The CI job must use an ephemeral service only.
// FORBIDDEN in every mode: Neon test branches, branch-selection env, remote/local developer DBs,
// maintenance URL fallback, legacy project fallback, and any alternate DATABASE_URL target.
// Import-safe: direct-run only; Production uses the immutable single-branch preflight.

import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import {
  validateSingleBranchDatabaseUrl,
  validateLocalCiDatabaseUrl,
  verifyDatabaseIdentityAndPrivileges,
  EXPECTED_PROJECT_ID,
  EXPECTED_BRANCH_ID,
  EXPECTED_BRANCH_NAME,
  EXPECTED_HOST,
  EXPECTED_DATABASE,
  EXPECTED_RUNTIME_USER,
  DATABASE_URL_ENV,
} from "./preflight.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..", "..");

const FORBIDDEN_ENV_VARS = [
  "NEON_TEST_DATABASE_URL",
  "NEON_TEST_PROJECT_ID",
  "NEON_TEST_BRANCH_ID",
  "PKE_TEST_TARGET",
  "LOCAL_TEST_MAINTENANCE_DATABASE_URL",
];

function redactUrl(value) {
  return String(value).replace(/(postgres(?:ql)?:\/\/[^:/?#\s]+:)[^@/?#\s]+@/gi, "$1<redacted>@");
}

// Load .env.test.local only for QA/test config (never as fallback target selection). Existing env wins.
function loadTestEnv() {
  const envPath = path.join(ROOT, ".env.test.local");
  let content;
  try { content = readFileSync(envPath, "utf8"); } catch { return; } // optional for preflight-only contexts
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let value = trimmed.slice(eqIdx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

export { validateSingleBranchDatabaseUrl };

export function assertNoForbiddenTestEnv(env = process.env) {
  // Allow only the exact CI disposable URL. Any local target outside this
  // narrow exception is explicitly forbidden (not merely absent from the list).
  const hasLocalTarget = typeof env.LOCAL_TEST_DATABASE_URL === "string" && env.LOCAL_TEST_DATABASE_URL.trim() !== "";
  if (hasLocalTarget && env.CI === "true" && env.NODE_ENV === "test") {
    const local = validateLocalCiDatabaseUrl(env.LOCAL_TEST_DATABASE_URL, env);
    if (local.ok && (!env.DATABASE_URL || env.DATABASE_URL === env.LOCAL_TEST_DATABASE_URL)) {
      const violations = FORBIDDEN_ENV_VARS.filter((key) =>
        env[key] !== undefined && String(env[key]).trim() !== ""
      );
      if (violations.length === 0) return true;
    }
  }

  const problems = [];
  if (hasLocalTarget) {
    problems.push("LOCAL_TEST_DATABASE_URL is FORBIDDEN outside the exact validated disposable CI/test loopback mode.");
  }
  for (const key of FORBIDDEN_ENV_VARS) {
    if (env[key] !== undefined && String(env[key]).trim() !== "") {
      problems.push(`${key} is FORBIDDEN (Revision 4: no alternate/test/branch-selection/local-db URLs outside the explicit disposable CI exception).`);
    }
  }
  if (problems.length) throw new Error(problems.join(" "));
  return true;
}

async function runDatabasePreflight(env) {
  if (env.CI === "true" || env.PKE_LOCAL_CI_DB === "1") {
    const url = env.LOCAL_TEST_DATABASE_URL;
    const result = validateLocalCiDatabaseUrl(url, env);
    if (!result.ok) throw new Error("Disposable PostgreSQL preflight failed: " + result.problems.map(p => "[" + p.code + "] " + p.message).join("; "));
    if (env.DATABASE_URL && env.DATABASE_URL !== url) throw new Error("DATABASE_URL conflicts with LOCAL_TEST_DATABASE_URL.");
    console.log("[run-integration] Disposable PostgreSQL target validated (127.0.0.1:5432/pke_ci_test, role pke_ci_runtime).");
    return url;
  }

  console.log("[run-integration] Running production single-branch preflight...");
  assertNoForbiddenTestEnv(env);
  const dbUrl = env[DATABASE_URL_ENV];
  const v = validateSingleBranchDatabaseUrl(dbUrl, env);
  if (!v.ok) throw new Error("Single-branch preflight failed: " + v.problems.map(p => "[" + p.code + "] " + p.message).join("; "));
  const db = await verifyDatabaseIdentityAndPrivileges(dbUrl, 15000);
  if (!db.ok) throw new Error("Database identity proof failed: " + db.problems.map(p => "[" + p.code + "] " + p.message).join("; "));
  console.log("[run-integration] Production database identity proof passed.");
  return dbUrl;
}

function runVitest(runtimeUrl) {
  return new Promise((resolve) => {
    const env = { ...process.env, DATABASE_URL: runtimeUrl, LOCAL_TEST_DATABASE_URL: runtimeUrl, NODE_ENV: "test" };
    for (const k of [...FORBIDDEN_ENV_VARS, "NEON_DATABASE_URL", "DIRECT_URL", "POSTGRES_URL", "PGHOST", "PGHOSTADDR", "PGPORT", "PGUSER", "PGPASSWORD", "PGDATABASE", "PGSSLMODE", "PGSERVICE", "PGSERVICEFILE", "POSTGRES_URL_NON_POOLING"]) {
      delete env[k];
    }
    const vitestEntry = path.join(ROOT, "node_modules", "vitest", "vitest.mjs");
    // Real-DB acceptance suite is opt-in by file path and must never inherit Neon secrets.
    const args = ["run", "--config", "vitest.config.local-postgres.ts", "src/test-db/local-postgres.acceptance.test.ts", "src/test-db/migration-145.integration.test.ts", "src/test-db/migration-146.integration.test.ts", "--environment", "node"];
    console.log("[run-integration] Starting real PostgreSQL integration Vitest (loopback-only CI database)...");
    const child = spawn(process.execPath, [vitestEntry, ...args], { cwd: ROOT, stdio: "inherit", env, windowsHide: true, shell: false });
    child.once("error", (error) => { console.error("[run-integration] Vitest spawn error:", redactUrl(error.message)); resolve(1); });
    child.once("close", (code, signal) => {
      if (signal) { console.error("[run-integration] Vitest terminated by signal " + signal); resolve(1); return; }
      console.log("[run-integration] Vitest exited with code " + code);
      resolve(Number.isInteger(code) ? code : 1);
    });
  });
}

export async function main() {
  const startTime = Date.now();
  try {
    console.log("=== PKE Integration Test Runner (Revision 4 — single project/branch) ===");
    console.log(`Timestamp: ${new Date().toISOString()}`);
    loadTestEnv();
    const dbUrl = await runDatabasePreflight(process.env);
    const exitCode = await runVitest(dbUrl);
    const duration = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`\n=== Integration run completed in ${duration}s, exit code: ${exitCode} ===`);
    return exitCode;
  } catch (error) {
    const message = redactUrl((error && error.message) || "unexpected error");
    console.error(`\n[run-integration] BLOCKED: ${message}`);
    return 1;
  }
}

const isDirectRun = (() => {
  try { if (!process.argv[1]) return false; return import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href; } catch { return false; }
})();
if (isDirectRun) {
  main().then((code) => { process.exitCode = code; }).catch((error) => {
    console.error(`[run-integration] BLOCKED: ${redactUrl((error && error.message) || "unexpected error")}`);
    process.exitCode = 1;
  });
}
