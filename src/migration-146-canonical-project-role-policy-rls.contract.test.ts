import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const migration = readFileSync(join(process.cwd(), "migrations/146_canonical_project_role_policy_rls.sql"), "utf8");
const api = readFileSync(join(process.cwd(), "src/index.ts"), "utf8");
const maritime = readFileSync(join(process.cwd(), "src/p17-maritime.ts"), "utf8");

describe("Migration 146 canonical Project Role policy RLS", () => {
  it("enables RLS on both canonical policy tables", () => {
    expect(migration).toContain("ALTER TABLE public.pke_project_role_permission_allowlist ENABLE ROW LEVEL SECURITY");
    expect(migration).toContain("ALTER TABLE public.pke_project_role_policy ENABLE ROW LEVEL SECURITY");
  });

  it("exposes only read-only allowlist SELECT to the runtime role", () => {
    expect(migration).toContain("FOR SELECT");
    expect(migration).toContain("TO app_runtime_secure");
    expect(migration).toContain("USING (true)");
    expect(migration).toContain("Deliberately no runtime policy is created on pke_project_role_policy");
    expect(migration).toContain("v_allowlist_select IS DISTINCT FROM true");
    expect(migration).toContain("v_policy_select OR v_policy_insert OR v_policy_update OR v_policy_delete");
    expect(migration).toContain("v_allowlist_insert OR v_allowlist_update OR v_allowlist_delete");
  });

  it("preserves the direct allowlist consumer and the SECURITY DEFINER trigger guards", () => {
    expect(api).toContain("FROM public.pke_project_role_permission_allowlist a");
    expect(maritime).toContain("pke_guard_project_role_permission_allowlist");
    expect(maritime).toContain("pke_guard_project_role_code_policy");
    expect(migration).toContain("p.prosecdef IS DISTINCT FROM true");
    expect(migration).toContain("pg_get_userbyid(p.proowner) <> 'neondb_owner'");
    expect(migration).toContain("neondb_owner must retain BYPASSRLS");
  });

  it("does not weaken runtime privileges or disable RLS", () => {
    expect(migration).not.toMatch(/GRANT\s+(INSERT|UPDATE|DELETE|ALL)\s+ON\s+TABLE\s+public\.pke_project_role/i);
    expect(migration).not.toMatch(/DISABLE\s+ROW\s+LEVEL\s+SECURITY/i);
    expect(migration).not.toContain("FORCE ROW LEVEL SECURITY");
  });

  it("is transactional and non-destructive", () => {
    expect((migration.match(/^BEGIN;$/gm) || []).length).toBe(1);
    expect((migration.match(/^COMMIT;$/gm) || []).length).toBe(1);
    expect(migration).not.toMatch(/^\s*(DROP TABLE|DROP SCHEMA|TRUNCATE)\b/im);
  });
});
