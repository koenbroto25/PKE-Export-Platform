import { describe, expect, it } from "vitest";
import { getCanonicalRoleTemplate } from "./role-catalogue.js";
import { readFileSync } from "node:fs";

describe("Finance role permission boundary", () => {
  it("keeps Project Admin read-only for Finance", () => {
    const template = getCanonicalRoleTemplate("project_admin");
    expect(template?.permissionCodes).toContain("finance.view");
    expect(template?.permissionCodes).not.toContain("finance.create");
    expect(template?.permissionCodes).not.toContain("finance.update");
    expect(template?.permissionCodes).not.toContain("finance.delete");
    expect(template?.permissionCodes).not.toContain("finance.cash_advance.request");
  });

  it("assigns Finance create, update and delete only to Finance", () => {
    const template = getCanonicalRoleTemplate("finance");
    expect(template?.permissionCodes).toEqual(expect.arrayContaining([
      "finance.view", "finance.create", "finance.update", "finance.delete",
    ]));
  });
  it("separates journal posting authority into an explicit Accounting Checker role", () => {
    const accountant = getCanonicalRoleTemplate("accounting");
    const checker = getCanonicalRoleTemplate("accounting_checker");
    expect(accountant?.permissionCodes).toContain("accounting.create");
    expect(accountant?.permissionCodes).not.toContain("accounting.post");
    expect(checker?.permissionCodes).toEqual(expect.arrayContaining(["project.view", "accounting.view", "accounting.post"]));
    expect(checker?.permissionCodes).not.toContain("accounting.create");
    expect(checker?.permissionCodes).not.toContain("accounting.update");
    expect(checker?.permissionCodes).not.toContain("accounting.delete");
    expect(checker?.restrictions.join(" ")).toContain("different user");
  });
  it("keeps Finance UI writes aligned with project finance.create and Admin FX reference authority", () => {
    const ui = readFileSync("frontend/src/App.tsx", "utf8");
    const financeStart = ui.indexOf("function FinancePage(");
    const financeEnd = ui.indexOf("\nfunction FinanceSubledgerPanel(", financeStart);
    const finance = ui.slice(financeStart, financeEnd);
    expect(finance).toContain("const canCreateFinance = projectPermissions.includes('finance.create');");
    expect(finance).not.toContain("const canCreateFinance = activeUser?.platformAdmin === true");
    expect(finance).toContain("const canManageGlobalReference = activeUser?.platformAdmin === true;");
    expect(finance).toContain("canUpdateFinance={projectPermissions.includes('finance.update')}");
    expect(finance).not.toContain("canUpdateFinance={canManageGlobalReference");
    expect(finance).toContain("if (manualTrialRequested) return <>");
    expect(finance).toContain("Finance Production tidak disimulasikan");
    expect(finance).toContain("!manualTrialRequested ? get('/fx-rates')");

  });


});