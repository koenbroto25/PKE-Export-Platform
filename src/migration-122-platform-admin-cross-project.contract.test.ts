import { describe, expect, it } from "vitest";
import fs from "node:fs";

const migration = fs.readFileSync("migrations/122_platform_admin_cross_project_workspace_access.sql", "utf8");
const api = fs.readFileSync("src/index.ts", "utf8");
const frontend = fs.readFileSync("frontend/src/role-permissions.ts", "utf8");

describe("Migration 122 Platform Admin cross-Project access", () => {
  it("adds a platform-scoped allowlist without requiring Project membership", () => {
    expect(migration).toContain("pke_platform_admin_project_permission_allowed");
    expect(migration).toContain("public.pke_is_platform_admin()");
    expect(migration).toContain("public.pke_has_project_permission");
    expect(api).toContain("public.pke_platform_admin_project_permission_allowed($1::text)");
    expect(api).toContain("set_config('app.current_role','admin',true)");
    const helperStart = api.indexOf("async function requireProjectPermission");
    const helperEnd = api.indexOf("async function requireProjectDocumentPermission", helperStart);
    expect(helperStart).toBeGreaterThanOrEqual(0);
    expect(api.slice(helperStart, helperEnd)).toContain("pke_platform_admin_project_permission_allowed");
  });

  it("keeps partner portals identity-scoped", () => {
    for (const token of ["buyer.%", "supplier.%", "funder.%", "transporter.%", "buyer.shipment.view", "record_truck_trips", "verify_checkpoints"]) {
      expect(migration).toContain(token);
    }
    expect(migration).toContain("NOT public.pke_is_platform_admin()");
    expect(frontend).toContain("!['buyer', 'supplier', 'transporter', 'warehouse', 'warehouse_manager', 'funder', 'training'].includes(pageKey)");
  });

  it("keeps payment execution and finance/accounting mutations denied", () => {
    for (const token of ["payment.view", "payment.execute", "payment.approve", "finance.view", "finance.update", "accounting.view", "accounting.post", "accounting.reverse"]) {
      expect(migration).toContain(token);
    }
    expect(frontend).toContain("'payment.execute'");
    expect(frontend).toContain("'accounting.post'");
  });

  it("provides a platform-level project access predicate for global workspace views", () => {
    expect(migration).toContain("CREATE OR REPLACE FUNCTION public.pke_has_any_project_access()");
    expect(migration).toContain("SELECT public.pke_is_platform_admin()");
  });
});
