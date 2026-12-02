import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const migrationPath = "migrations/120_buyer_document_visibility_projection.sql";
const manifestPath = "migration_release_manifest_p20_buyer_documents_120.json";
const migration = readFileSync(migrationPath, "utf8");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const sha256 = createHash("sha256").update(migration).digest("hex");
const release = manifest.migrations?.find((item) => item.migration_number === 120);
const checks = [
  ["migration SHA-256 matches release manifest", release?.sha256 === sha256 && release?.source_sha_verified === true],
  ["Production application is recorded as applied", manifest.production_application === "applied" && release?.application_status === "applied" && release?.status === "applied"],
  ["target is the canonical Production branch", release?.applied_to_branch === "production" && release?.applied_to_branch_id === "br-damp-shape-b3xlh4nr"],
  ["isolated and Production verification evidence is recorded", release?.isolated_validation === "passed" && /policy present/i.test(release?.production_verification ?? "") && /RLS enabled/i.test(release?.production_verification ?? "")],
  ["migration defines the Buyer document RLS policy", /CREATE POLICY\s+buyer_project_export_documents_read/i.test(migration)],
  ["Production migration ledger reconciliation is recorded", manifest.production_ledger_reconciliation?.status === "recorded" && manifest.production_ledger_reconciliation?.ledger_id === 73 && manifest.production_ledger_reconciliation?.filename === release?.filename && manifest.production_ledger_reconciliation?.sha256 === sha256 && manifest.production_ledger_reconciliation?.verified_against_live_production === true],
  ["stale prepared-only header is explicitly reconciled without changing applied SQL bytes", manifest.source_header_reconciliation?.status === "historical_comment_retained_to_preserve_applied_source_hash" && /stale header comment/i.test(manifest.source_header_reconciliation?.note ?? "")],
];
for (const [label, passed] of checks) console.log(`${passed ? "PASS" : "FAIL"} ${label}`);
if (checks.some(([, passed]) => !passed)) process.exit(1);
