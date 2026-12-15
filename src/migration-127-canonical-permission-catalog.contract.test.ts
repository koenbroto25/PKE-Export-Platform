import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CANONICAL_ROLE_TEMPLATES } from "./role-catalogue.ts";

const migration = readFileSync(new URL("../migrations/127_canonical_permission_catalog_completion.sql", import.meta.url), "utf8");

describe("Migration 127 canonical permission catalog completion", () => {
  it("seeds every permission code referenced by every canonical role", () => {
    const canonical = new Set(CANONICAL_ROLE_TEMPLATES.flatMap((role) => [...role.permissionCodes]).filter((permission) => permission !== "accounting.post"));
    const seeded = new Set([...migration.matchAll(/\('([^']+)',\s*'([^']+)'/g)].map((match) => match[2]));
    expect(canonical.size).toBe(155);
    expect(seeded).toEqual(canonical);
  });

  it("is additive and does not grant permissions to existing roles or users", () => {
    expect(migration).toContain("ON CONFLICT (code) DO NOTHING");
    expect(migration).toContain("LOCK TABLE public.permissions IN SHARE ROW EXCLUSIVE MODE");
    expect(migration).not.toMatch(/INSERT\s+INTO\s+public\.project_role_permissions/i);
    expect(migration).not.toMatch(/INSERT\s+INTO\s+public\.project_members/i);
    expect(migration).not.toMatch(/UPDATE\s+public\.permissions/i);
    expect(migration).not.toMatch(/DELETE\s+FROM\s+public\.permissions/i);
  });
});
