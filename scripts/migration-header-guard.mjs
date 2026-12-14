/**
 * Migration header guard — defense-in-depth for DB-C5.
 *
 * The generic migration runner (scripts/migrate.mjs) already blocks migrations
 * numbered 058+ from Production apply/baseline. This module adds a HEADER-COMMENT
 * parser that catches any migration file whose first comment lines contain
 * "do not apply to Production" or "UAT-only", regardless of migration number.
 *
 * This is a static guard: it reads file contents, never connects to a database.
 * It is safe to use in dry-run, CI, and pre-deployment checks.
 */

import fs from "node:fs";
import path from "node:path";

/**
 * Patterns that mark a migration as UAT-only or Production-restricted.
 * The check is case-insensitive and scans the first 10 lines of the file.
 */
const RESTRICTION_PATTERNS = [
  /do\s+not\s+apply\s+to\s+production/i,
  /uat[-\s]*only/i,
  /apply\s+to\s+the\s+isolated\s+.*\s+uat\s+branch/i,
  /production.*without\s+separate\s+owner\s+approval/i,
];

const MAX_HEADER_LINES = 10;

/**
 * Checks whether a migration SQL file is marked as UAT-only or
 * Production-restricted based on its header comments.
 *
 * @param {string} filePath — absolute or relative path to the .sql file
 * @returns {{ restricted: boolean, reason: string | null }}
 */
export function isMigrationRestricted(filePath) {
  if (!filePath || typeof filePath !== "string") {
    return { restricted: false, reason: null };
  }
  let content;
  try {
    content = fs.readFileSync(filePath, "utf8");
  } catch {
    return { restricted: false, reason: null };
  }
  const lines = content.split("\n").slice(0, MAX_HEADER_LINES);
  const header = lines.join("\n");
  for (const pattern of RESTRICTION_PATTERNS) {
    const match = header.match(pattern);
    if (match) {
      return {
        restricted: true,
        reason: `Migration header contains restriction: "${match[0].trim()}"`,
      };
    }
  }
  return { restricted: false, reason: null };
}

/**
 * Scans a directory of migration files and returns the list of restricted ones.
 *
 * @param {string} dir — directory containing .sql migration files
 * @returns {Array<{ file: string, reason: string }>}
 */
export function listRestrictedMigrations(dir) {
  const resolvedDir = path.resolve(dir);
  if (!fs.existsSync(resolvedDir) || !fs.statSync(resolvedDir).isDirectory()) {
    return [];
  }
  const sqlFiles = fs.readdirSync(resolvedDir)
    .filter((f) => /^\d{3}_.*\.sql$/i.test(f))
    .sort();
  const restricted = [];
  for (const file of sqlFiles) {
    const result = isMigrationRestricted(path.join(resolvedDir, file));
    if (result.restricted) {
      restricted.push({ file, reason: result.reason });
    }
  }
  return restricted;
}

/**
 * Guard function: throws if any restricted migration would be applied to
 * a Production target. Call this before any migration apply operation.
 *
 * @param {string} migrationsDir — directory containing .sql migration files
 * @param {string} targetLabel — human-readable label for the target environment
 * @throws {Error} if a restricted migration is found and target is Production
 */
export function guardProductionApply(migrationsDir, targetLabel = "Production") {
  const restricted = listRestrictedMigrations(migrationsDir);
  if (restricted.length === 0) return;
  const isProductionTarget = /production|prod|neondb/i.test(targetLabel);
  if (!isProductionTarget) return;
  const fileList = restricted.map((r) => `  - ${r.file}: ${r.reason}`).join("\n");
  throw new Error(
    `BLOCKED: ${restricted.length} migration(s) are marked as UAT-only or ` +
    `"do not apply to Production" but the target is ${targetLabel}.\n${fileList}`
  );
}
