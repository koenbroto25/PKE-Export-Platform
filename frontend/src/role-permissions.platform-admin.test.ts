import { describe, expect, it } from "vitest";
import { hasPageAccess, hasProjectPermission, visiblePageKeys } from "./role-permissions";

const platformAdmin = {
  platformAdmin: true,
  isAdmin: true,
  selectedProjectId: "test-project-without-membership",
  projectMemberships: [],
  projectPermissions: [],
  projectPermissionsLoading: false,
};

describe("Manual Trial partner portal entry", () => {
  it("allows the synthetic Buyer persona to open its own portal while server-side identity mapping loads", () => {
    const buyer = { role: "buyer", manualTrialMode: true, buyerPortalEnabled: false };
    expect(hasPageAccess("buyer", buyer)).toBe(true);
  });

  it("does not grant the Buyer portal to an unmapped production account", () => {
    const buyer = { role: "buyer", manualTrialMode: false, buyerPortalEnabled: false };
    expect(hasPageAccess("buyer", buyer)).toBe(false);
  });

  it("allows the synthetic Supplier persona to open its own empty-by-default portal", () => {
    const supplier = { role: "supplier", manualTrialMode: true, selectedProjectId: "", projectPermissions: [] };
    expect(hasPageAccess("supplier", supplier)).toBe(true);
  });

  it("does not grant the Supplier portal to an unmapped production account", () => {
    const supplier = { role: "supplier", manualTrialMode: false, selectedProjectId: "", projectPermissions: [] };
    expect(hasPageAccess("supplier", supplier)).toBe(false);
  });
});

describe("Platform Admin cross-project workspace access", () => {
  it("can open the internal workspace without Project membership or assigned Project permissions", () => {
    for (const page of ["dashboard", "projects", "contracts", "operations", "finance", "compliance", "reports", "access", "project-detail", "project-edit", "project-configuration", "project-roles", "project-members", "field", "my-work", "p1-workflows", "pks-sites", "port-network", "maritime-operations"]) {
      expect(hasPageAccess(page, platformAdmin), page).toBe(true);
    }
    expect(visiblePageKeys(platformAdmin)).toContain("dashboard");
    expect(visiblePageKeys(platformAdmin)).toContain("projects");
  });

  it("does not inherit partner-portal personas or the isolated training simulator", () => {
    for (const page of ["buyer", "supplier", "transporter", "warehouse", "funder", "training"]) {
      expect(hasPageAccess(page, platformAdmin), page).toBe(false);
    }
  });

  it("keeps prohibited payment and Accounting posting actions denied", () => {
    expect(hasProjectPermission("project.view", platformAdmin)).toBe(true);
    expect(hasProjectPermission("finance.view", platformAdmin)).toBe(true);
    expect(hasProjectPermission("payment.view", platformAdmin)).toBe(true);
    for (const permission of ["finance.create", "finance.update", "finance.delete", "finance.cash_advance.request", "accounting.create", "accounting.update", "accounting.delete", "payment.approve", "payment.execute", "payment.request", "payment.reconcile", "accounting.post", "accounting.reverse"]) {
      expect(hasProjectPermission(permission, platformAdmin), permission).toBe(false);
    }
  });
});
