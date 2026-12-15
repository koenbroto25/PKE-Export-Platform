import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CANONICAL_ROLE_TEMPLATES } from "./role-catalogue.ts";

const migration = readFileSync(new URL("../migrations/128_canonical_role_permission_allowlist_alignment.sql", import.meta.url), "utf8");

describe("Migration 128 canonical role permission allowlist alignment", () => {
  it("contains every permission pair from every project-scoped canonical role", () => {
    const expected = new Set(
      CANONICAL_ROLE_TEMPLATES
        .filter((role) => role.scope === "project" && role.code !== "accounting_checker")
        .flatMap((role) => role.permissionCodes.map((permission) => role.code + "|" + permission)),
    );
    const actual = new Set(
      [...migration.matchAll(/\('([^']+)',\s*'([^']+)'\)/g)]
        .map((match) => match[1] + "|" + match[2]),
    );
    expect(expected.size).toBe(408);
    expect(actual).toEqual(expected);
  });

  it("adds allowlist metadata only and never grants project permissions directly", () => {
    expect(migration).toContain("ON CONFLICT (role_code, permission_code) DO NOTHING");
    expect(migration).toContain("JOIN public.pke_project_role_policy");
    expect(migration).not.toMatch(/INSERT\s+INTO\s+public\.project_role_permissions/i);
    expect(migration).not.toMatch(/DELETE\s+FROM\s+public\.pke_project_role_permission_allowlist/i);
    expect(migration).not.toMatch(/UPDATE\s+public\.pke_project_role_permission_allowlist/i);
  });
});
