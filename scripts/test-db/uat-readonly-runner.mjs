// Dedicated isolated UAT read-only integration runner.
// Never falls back to DATABASE_URL or Production. No DDL/DML is executed.
// CI reads the credential only from the PKE_UAT_DATABASE_URL Actions secret.
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

export const UAT_TARGET = Object.freeze({
  projectId: "purple-base-63944903",
  branchId: "br-ancient-sun-b34xn9ko",
  branchName: "pre-consolidation-production-recovery-20261204",
  host: "ep-flat-cell-b38z0q95.c-4.ap-southeast-1.aws.neon.tech",
  database: "neondb",
  port: 5432,
  runtimeUser: "app_runtime_secure",
});
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

export function validateUatTarget(env = process.env) {
  const problems = [];
  if (env.PKE_UAT_PROJECT_ID !== UAT_TARGET.projectId) problems.push("PKE_UAT_PROJECT_ID must identify the approved Neon project.");
  if (env.PKE_UAT_BRANCH_ID !== UAT_TARGET.branchId) problems.push("PKE_UAT_BRANCH_ID must identify the current isolated UAT branch.");
  if (env.PKE_UAT_BRANCH_NAME !== UAT_TARGET.branchName) problems.push("PKE_UAT_BRANCH_NAME must identify the current isolated UAT branch.");
  const raw = env.PKE_UAT_DATABASE_URL;
  if (!raw || typeof raw !== "string") return { ok: false, problems: [...problems, "PKE_UAT_DATABASE_URL is required; DATABASE_URL fallback is forbidden."] };
  if (/\s/.test(raw)) return { ok: false, problems: [...problems, "PKE_UAT_DATABASE_URL contains whitespace."] };
  let url;
  try { url = new URL(raw); } catch { return { ok: false, problems: [...problems, "PKE_UAT_DATABASE_URL is malformed."] }; }
  if (!["postgres:", "postgresql:"].includes(url.protocol)) problems.push("UAT URL must use PostgreSQL protocol.");
  if (url.hostname !== UAT_TARGET.host) problems.push("UAT URL host does not match the allowlisted UAT endpoint.");
  if (Number(url.port || 5432) !== UAT_TARGET.port) problems.push("UAT URL port must be 5432.");
  if (url.pathname.replace(/^\//, "") !== UAT_TARGET.database) problems.push("UAT database must be neondb.");
  let username = "";
  try { username = decodeURIComponent(url.username); } catch {}
  if (username !== UAT_TARGET.runtimeUser) problems.push("UAT role must be app_runtime_secure.");
  if (!url.password) problems.push("UAT URL password is required.");
  if (!["require", "verify-ca", "verify-full"].includes(url.searchParams.get("sslmode"))) problems.push("UAT URL must require TLS.");
  for (const key of url.searchParams.keys()) if (!["sslmode", "uselibpqcompat", "sslrootcert", "channel_binding"].includes(key)) problems.push("UAT URL has unsupported query parameters.");
  if (url.hash) problems.push("UAT URL fragments are forbidden.");
  if (env.DATABASE_URL && env.DATABASE_URL.trim()) problems.push("DATABASE_URL must be unset to prevent accidental Production targeting.");
  if (env.NEON_TEST_DATABASE_URL || env.LOCAL_TEST_DATABASE_URL) problems.push("Alternate/local database URLs are forbidden.");
  return { ok: problems.length === 0, problems };
}

export async function main(env = process.env) {
  const result = validateUatTarget(env);
  if (!result.ok) {
    console.error("[uat-readonly] BLOCKED:", result.problems.join(" "));
    return 1;
  }
  const childEnv = { ...env, PKE_UAT_DATABASE_URL: env.PKE_UAT_DATABASE_URL, NODE_ENV: "test" };
  for (const key of ["DATABASE_URL", "NEON_DATABASE_URL", "DIRECT_URL", "POSTGRES_URL", "POSTGRES_URL_NON_POOLING", "PGHOST", "PGHOSTADDR", "PGPORT", "PGUSER", "PGPASSWORD", "PGDATABASE", "NEON_TEST_DATABASE_URL", "LOCAL_TEST_DATABASE_URL"]) delete childEnv[key];
  const vitest = path.join(ROOT, "node_modules", "vitest", "vitest.mjs");
  const child = spawn(process.execPath, [vitest, "run", "--config", "vitest.config.uat.integration.ts"], {
    cwd: ROOT, env: childEnv, stdio: "inherit", windowsHide: true, shell: false,
  });
  return await new Promise(resolve => {
    child.once("error", error => { console.error("[uat-readonly] spawn failed:", error.message); resolve(1); });
    child.once("close", (code, signal) => resolve(signal || !Number.isInteger(code) ? 1 : code));
  });
}
const direct = (() => { try { return !!process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href; } catch { return false; } })();
if (direct) main().then(code => { process.exitCode = code; }).catch(() => { console.error("[uat-readonly] BLOCKED: unexpected runner failure."); process.exitCode = 1; });
