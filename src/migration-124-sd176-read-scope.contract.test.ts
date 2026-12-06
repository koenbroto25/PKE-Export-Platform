import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Migration 124 — SD-176 runtime read scope", () => {
  const sql = readFileSync(new URL("../migrations/124_sd176_simulation_catalog_read_scope.sql", import.meta.url), "utf8");

  it("grants only SELECT visibility for the exact simulation record to app_runtime_secure", () => {
    expect(sql).toMatch(/CREATE POLICY p17b_simulation_sd176_runtime_read/i);
    expect(sql).toMatch(/FOR SELECT\\s+TO app_runtime_secure/i);
    expect(sql).toMatch(/scenario_code\s*=\s*'SD-176-ALL-MODULES'/i);
    expect(sql).toMatch(/project_id\s*=\s*'d0000000-0000-4000-8000-000000000002'::uuid/i);
    expect(sql).toMatch(/simulation_only IS TRUE/i);
    expect(sql).toMatch(/scenario_status\s*=\s*'simulation'/i);
  });

  it("does not grant table privileges or define a write policy", () => {
    expect(sql).not.toMatch(/GRANT\s+(?!SELECT\b)[A-Z, ]+\s+ON/i);
    expect(sql).not.toMatch(/FOR\s+(INSERT|UPDATE|DELETE|ALL)\b/i);
    expect(sql).not.toMatch(/BYPASSRLS|DISABLE ROW LEVEL SECURITY|ALTER TABLE/i);
  });
});
