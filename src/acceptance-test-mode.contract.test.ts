import { afterEach, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isAcceptanceTestDatabaseUrl, isTestMode } from "./auth.js";

const original = {
  nodeEnv: process.env.NODE_ENV,
  acceptance: process.env.PKE_ACCEPTANCE_TEST_MODE,
  database: process.env.DATABASE_URL,
  local: process.env.LOCAL_TEST_DATABASE_URL,
};

afterEach(() => {
  if (original.nodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = original.nodeEnv;
  if (original.acceptance === undefined) delete process.env.PKE_ACCEPTANCE_TEST_MODE; else process.env.PKE_ACCEPTANCE_TEST_MODE = original.acceptance;
  if (original.database === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = original.database;
  if (original.local === undefined) delete process.env.LOCAL_TEST_DATABASE_URL; else process.env.LOCAL_TEST_DATABASE_URL = original.local;
});

describe("acceptance-only ephemeral JWT boundary", () => {
  it("enables ephemeral JWTs only for the exact acceptance database and runtime role", () => {
    process.env.NODE_ENV = "test";
    process.env.PKE_ACCEPTANCE_TEST_MODE = "true";
    process.env.DATABASE_URL = "postgresql://app_runtime_secure:secret@ep-odd-resonance-b3zb42fw-pooler.c-4.ap-southeast-1.aws.neon.tech/pke_acceptance?sslmode=require";
    delete process.env.LOCAL_TEST_DATABASE_URL;
    expect(process.env.NODE_ENV).toBe("test");
    expect(isAcceptanceTestDatabaseUrl(process.env.DATABASE_URL)).toBe(true);
    expect(isTestMode()).toBe(true);
  });

  it.each([
    "postgresql://app_runtime_secure:secret@ep-odd-resonance-b3zb42fw-pooler.c-4.ap-southeast-1.aws.neon.tech/neondb?sslmode=require",
    "postgresql://neondb_owner:secret@ep-odd-resonance-b3zb42fw-pooler.c-4.ap-southeast-1.aws.neon.tech/pke_acceptance?sslmode=require",
    "postgresql://app_runtime_secure:secret@wrong-host.example/pke_acceptance?sslmode=require",
    "postgresql://app_runtime_secure:secret@ep-odd-resonance-b3zb42fw-pooler.c-4.ap-southeast-1.aws.neon.tech/pke_acceptance?sslmode=disable",
  ])("rejects an unsafe acceptance target: %s", (databaseUrl) => {
    process.env.NODE_ENV = "test";
    process.env.PKE_ACCEPTANCE_TEST_MODE = "true";
    process.env.DATABASE_URL = databaseUrl;
    delete process.env.LOCAL_TEST_DATABASE_URL;
    expect(isTestMode()).toBe(false);
  });

  it("never enables ephemeral JWTs outside NODE_ENV=test or without explicit opt-in", () => {
    process.env.NODE_ENV = "production";
    process.env.PKE_ACCEPTANCE_TEST_MODE = "true";
    process.env.DATABASE_URL = "postgresql://app_runtime_secure:secret@ep-odd-resonance-b3zb42fw-pooler.c-4.ap-southeast-1.aws.neon.tech/pke_acceptance?sslmode=require";
    delete process.env.LOCAL_TEST_DATABASE_URL;
    expect(isTestMode()).toBe(false);
    process.env.NODE_ENV = "test";
    process.env.PKE_ACCEPTANCE_TEST_MODE = "false";
    expect(isTestMode()).toBe(false);
  });
});


describe("isolated acceptance database provisioning safety contract", () => {
  const provisioner = readFileSync(join(process.cwd(), "scripts/test-db/provision-acceptance-schema.mjs"), "utf8");
  const workflow = readFileSync(join(process.cwd(), ".github/workflows/pke-acceptance-database.yml"), "utf8");
  const roleAllowlistMigration = readFileSync(join(process.cwd(), "migrations/125_project_role_permission_allowlist_runtime_read.sql"), "utf8");
  const funderShareMigration = readFileSync(join(process.cwd(), "migrations/056_project_context_and_funder_report_shares.sql"), "utf8");
  const roleAllowlistManifest = JSON.parse(readFileSync(join(process.cwd(), "migration_release_manifest_p20_role_allowlist_125.json"), "utf8"));

  it("resumes only a complete schema restore and makes reference/config/SD fixtures idempotent", () => {
    expect(provisioner).toContain("if (existing === 0)");
    expect(provisioner).toContain("existing !== sourceRelations");
    expect(provisioner).toContain("relationInventoryDigest(targetPool)");
    expect(provisioner).toContain("ON CONFLICT DO NOTHING");
    expect(provisioner).toContain("tableDigest(sourcePool, table)");
    expect(provisioner).toContain("Existing SD acceptance Project fixture does not match");
    expect(provisioner).toContain("Existing SD-176 scenario fixture does not match");
    expect(provisioner).not.toMatch(/\b(DROP\s+SCHEMA|DROP\s+TABLE|TRUNCATE)\b/i);
  });

  it("grants only read access required by the Project role-template activation route", () => {
    expect(roleAllowlistMigration).toContain("GRANT SELECT ON public.pke_project_role_permission_allowlist TO app_runtime_secure");
    expect(roleAllowlistMigration).toContain("has_table_privilege('app_runtime_secure','public.pke_project_role_permission_allowlist','SELECT')");
    expect(roleAllowlistMigration).toContain("has_table_privilege('app_runtime_secure','public.pke_project_role_permission_allowlist','INSERT')");
    expect(roleAllowlistMigration).not.toMatch(/GRANT\s+(INSERT|UPDATE|DELETE|ALL)\b/i);
    expect(provisioner).toContain("125_project_role_permission_allowlist_runtime_read.sql");
    expect(provisioner).toContain("056_project_context_and_funder_report_shares.sql");
    expect(provisioner).not.toContain("await targetPool.query(funderShareOverlay)");
    expect(provisioner).not.toContain("await targetPool.query(roleAllowlistOverlay)");
    expect(provisioner).toContain("sourceAppliedMigrations");
    expect(provisioner).toContain("ON CONFLICT (code) DO UPDATE");
    expect(provisioner).not.toContain("reconcileFunderPermissionIdentity");
    expect(provisioner).toContain('rowsEqual(row, targetByCode.get(row.code), ["id"])');
    expect(provisioner).not.toContain("id=EXCLUDED.id");
    expect(provisioner).toContain("ON CONFLICT (role_code,permission_code) DO UPDATE");
    expect(provisioner).toContain("relationInventoryDigest(targetPool)");
    expect(provisioner).not.toContain("relationInventoryDigest(targetPool, true)");
    expect(funderShareMigration).toContain("CREATE TABLE IF NOT EXISTS public.project_funder_report_shares");
    expect(funderShareMigration).toContain("ALTER TABLE public.project_funder_report_shares FORCE ROW LEVEL SECURITY");
    expect(funderShareMigration).toContain("pke_report_runs_funder_shared_select");
  });

  it("pins the applied migration 125 source hash and records the Production release", () => {
    const actual = createHash("sha256").update(roleAllowlistMigration).digest("hex");
    expect(roleAllowlistManifest.migrations[0]).toMatchObject({
      migration_number: 125,
      filename: "125_project_role_permission_allowlist_runtime_read.sql",
      sha256: actual,
      status: "applied",
      source_sha_verified: true,
    });
    expect(roleAllowlistManifest.production_application).toBe("applied");
    expect(roleAllowlistManifest.owner_approval.status).toBe("approved");
  });

  it("runs isolated acceptance on relevant main changes and only manually when explicitly confirmed", () => {
    expect(workflow).toContain("workflow_dispatch:");
    expect(workflow).toContain("confirm_acceptance_database");
    expect(workflow).toContain("inputs.confirm_acceptance_database == true");
    expect(workflow).toMatch(/branches:\s+- main/);
    expect(workflow).toMatch(/paths:\s+- "src\/\*\*"/);
    expect(workflow).toContain('      - "api/**"');
    expect(workflow).toContain('      - "migrations/**"');
    expect(workflow).toContain('      - "scripts/test-db/**"');
    expect(workflow).toContain("github.event_name == 'push'");
    expect(workflow).toContain("cancel-in-progress: false");
    expect(workflow).not.toMatch(/^\s{2}pull_request:/m);
    expect(workflow).toContain("PKE_ACCEPTANCE_SOURCE_DATABASE_URL");
    expect(workflow).toContain("PKE_ACCEPTANCE_OWNER_DATABASE_URL");
    expect(workflow).toContain("PKE_ACCEPTANCE_RUNTIME_DATABASE_URL");
    expect(workflow).toContain("scripts/test-db/apply-acceptance-migrations-127-128.mjs");
    expect(workflow).toContain("scripts/test-db/apply-acceptance-migration-129.mjs");
    expect(workflow).toContain("scripts/test-db/apply-acceptance-migration-130.mjs");
    expect(workflow).toContain("scripts/test-db/apply-acceptance-migration-131.mjs");
  });
});
