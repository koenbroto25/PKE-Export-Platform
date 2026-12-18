import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
const adminDashboard = read("frontend/src/AdminControlCenter.tsx");
const roleDashboard = read("frontend/src/RoleDashboardPage.tsx");
const pmProject360 = read("frontend/src/PMProject360.tsx");
const api = read("src/index.ts");
const app = read("frontend/src/App.tsx");
const unitWorkflow = read(".github/workflows/unit-tests.yml");
const retiredUatRunner = read("scripts/test-db/uat-readonly-runner.mjs");

describe("P66 visual management dashboard contract", () => {
  it("mounts the Admin Control Center on the active role dashboard route", () => {
    expect(roleDashboard).toContain("import AdminControlCenter from './AdminControlCenter'");
    expect(roleDashboard).toContain("<AdminControlCenter");
    expect(roleDashboard).toContain("adminPortfolio");
  });

  it("serves portfolio aggregates only to an authenticated Platform Admin", () => {
    const start = api.indexOf('app.get("/api/v1/admin/portfolio-summary"');
    const end = api.indexOf("// Project operating profile", start);
    expect(start).toBeGreaterThanOrEqual(0);
    const route = api.slice(start, end);
    expect(route).toContain("requireAuth, requireAdmin");
    expect(route).toContain("public.project_work_items");
    expect(route).toContain("public.projects");
    expect(route).toContain('status: "unconfigured"');
    expect(route).toContain('scope: "platform_admin"');
    expect(route).toContain("COUNT(DISTINCT settlement_unit)=1");
    expect(route).toContain("COUNT(settlement_unit)=COUNT(*)");
    expect(route).toContain("COUNT(target_quantity)=COUNT(*)");
  });

  it("groups Admin portfolio signals into a compact action-oriented hierarchy", () => {
    expect(adminDashboard).toContain("Admin Control Center");
    expect(adminDashboard).toContain("Ringkasan portofolio");
    expect(adminDashboard).toContain("Perlu tindakan");
    expect(adminDashboard).toContain("Komposisi proyek");
    expect(adminDashboard).toContain("Progress proyek");
    expect(adminDashboard).toContain("Daftar proyek");
    expect(adminDashboard).toContain("uniqueExceptions");
    expect(adminDashboard).toContain("const statusCounts");
    expect(adminDashboard).toContain("bukti rekonsiliasi yang telah diterima");
    expect(roleDashboard).toContain("Target vs aktual jadwal: belum terverifikasi");
    expect(roleDashboard).toContain("Persentase status task bukan persentase penyelesaian Project.");
  });

  it("renders PM evidence counts without treating record volume as readiness", () => {
    expect(pmProject360).toContain("Volume evidence per domain");
    expect(pmProject360).toContain("Jumlah record terverifikasi; bukan progress atau readiness");
    expect(pmProject360).toContain("No Data terverifikasi");
  });

  it("keeps CI on main and retires the alternate Neon UAT branch runner", () => {
    expect(unitWorkflow).toContain("branches:\n      - main");
    expect(unitWorkflow).not.toContain("br-ancient-sun-b34xn9ko");
    expect(retiredUatRunner).toContain("fail-closed");
    expect(retiredUatRunner).not.toContain("br-ancient-sun-b34xn9ko");
  });

  it("renders evidence-qualified quantity progress on Admin and PM workspaces", () => {
    expect(adminDashboard).toContain("Progress proyek");
    expect(adminDashboard).toContain("bukti rekonsiliasi yang telah diterima");
    expect(adminDashboard).toContain("target.status === 'verified'");
    expect(adminDashboard).toContain("projectProgress");
    expect(pmProject360).toContain("Verified quantity & delivery blockers");
    expect(pmProject360).toContain("const progressPercent = finiteNumber(target?.progressPercent)");
    expect(pmProject360).toContain("const quantityVerified = target?.status === 'verified'");
    expect(pmProject360).toContain("aria-valuenow={progressWidth}");
    expect(pmProject360).not.toContain("Number(progressSummary.target.progressPercent)||0");
    expect(pmProject360).toContain("Schedule health: UNCONFIGURED");
    expect(app).toContain("get('/projects/'+encodeURIComponent(id)+'/progress-summary')");
    expect(app).toContain("progressAuthorized={canTasks && canOperations}");
    const progressStart = api.indexOf('app.get("/api/v1/projects/:projectId/progress-summary"');
    const progressEnd = api.indexOf("// Project operating profile", progressStart);
    const progressRoute = api.slice(progressStart, progressEnd);
    expect(progressRoute).toContain('requireProjectPermission(req, res, projectId, "project.tasks.view")');
    expect(progressRoute).toContain('requireProjectPermission(req, res, projectId, "operations.view")');
  });
});
