import { describe, expect, it } from "vitest";
import fs from "node:fs";

const migration = fs.readFileSync("migrations/123_restore_project_permission_and_document_resolvers.sql", "utf8");

describe("Migration 123 Production resolver restoration", () => {
  it("restores the permission-context resolver used by every role-scoped API request", () => {
    expect(migration).toContain("CREATE OR REPLACE FUNCTION public.pke_resolve_project_permission_context");
    expect(migration).toContain("public.pke_current_user_id()");
    expect(migration).toContain("a.revoked_at IS NULL");
    expect(migration).toContain("pm.deactivated_at IS NULL");
    expect(migration).toContain("GRANT EXECUTE ON FUNCTION public.pke_resolve_project_permission_context(uuid, text[]) TO app_runtime_secure");
  });

  it("restores the document-to-Project resolver and runtime grants", () => {
    expect(migration).toContain("CREATE OR REPLACE FUNCTION public.pke_project_document_project_id");
    expect(migration).toContain("public.pke_is_platform_admin()");
    expect(migration).toContain("public.pke_has_project_permission(d.project_id, 'documents.view')");
    expect(migration).toContain("GRANT EXECUTE ON FUNCTION public.pke_project_document_project_id(uuid) TO app_runtime_secure");
  });

  it("does not write business rows or grant broad database privileges", () => {
    expect(migration).not.toMatch(/\b(INSERT INTO|UPDATE public\.|DELETE FROM)\b/i);
    expect(migration).toContain("REVOKE ALL ON FUNCTION");
    expect(migration).toContain("BEGIN;");
    expect(migration).toContain("COMMIT;");
  });
});
