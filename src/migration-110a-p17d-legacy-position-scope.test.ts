import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(new URL("../migrations/110a_p17d_legacy_position_project_scope.sql", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../migration_release_manifest_p17d_110a.json", import.meta.url), "utf8"));
const verifier = readFileSync(new URL("../scripts/verify-p17d-110a.mjs", import.meta.url), "utf8");

describe("P17-D Migration 110a prepared release package", () => {
  it("pins the prepared SQL to the current Production ledger without authorizing application", () => {
    const sha = createHash("sha256").update(migration).digest("hex");
    expect(manifest.expected_current_last_ledger_id).toBe(84);
    expect(manifest.expected_next_ledger_id).toBe(85);
    expect(manifest.owner_approval.status).toBe("pending");
    expect(manifest.owner_approval.exact_sha256).toBe(sha);
    expect(manifest.migration.sha256).toBe(sha);
    expect(manifest.migration.status).toBe("prepared");
    expect(manifest.migration.production_applied).toBe(false);
    expect(manifest.production_application.status).toBe("not_applied");
  });

  it("enforces maker-checker for Admin and Project reviewer AIS observation review", () => {
    for (const policy of [
      "p17d_vessel_position_admin_pending_select",
      "p17d_vessel_position_admin_review_update",
      "p17d_vessel_position_independent_review_update",
    ]) {
      const start = migration.indexOf("CREATE POLICY " + policy);
      const end = migration.indexOf(";", start);
      const block = migration.slice(start, end);
      expect(start).toBeGreaterThan(-1);
      expect(block).toContain("created_by IS DISTINCT FROM public.pke_current_user_id()");
    }
    expect(migration).toContain("reviewed_by = public.pke_current_user_id()");
    expect(migration).toContain("reviewed_at IS NOT NULL");
  });

  it("keeps legacy position reads Project-scoped and separates them from licensed source observations", () => {
    expect(migration).toContain("source_id IS NULL");
    expect(migration).toContain("AND EXISTS (");
    expect(migration).toContain("app.current_project_id");
    expect(migration).toContain("public.pke_has_project_permission");
    const legacyPolicyStart = migration.indexOf("CREATE POLICY pke_scope_select");
    const legacyPolicyEnd = migration.indexOf(";", legacyPolicyStart);
    expect(migration.slice(legacyPolicyStart, legacyPolicyEnd)).not.toContain("pke_has_any_project_permission");
    expect(migration).toContain("source_id IS NOT NULL");
  });

  it("verifies the new independent-review policies and preserves an unapplied transaction package", () => {
    expect(migration.match(/^BEGIN;$/gm)).toHaveLength(1);
    expect(migration.match(/^COMMIT;$/gm)).toHaveLength(1);
    expect(migration).not.toContain("DROP TABLE");
    expect(migration).not.toContain("DROP SCHEMA");
    expect(migration).not.toContain("TRUNCATE");
    expect(verifier).toContain("expected_current_last_ledger_id!==84");
    expect(verifier).toContain("expected_next_ledger_id!==85");
    expect(verifier).toContain("created_by IS DISTINCT FROM");
    expect(verifier).toContain("Production remains at ledger 84; no migration was applied.");
  });
});
