import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getWorkUrgency } from "../../frontend/src/work-urgency";

describe("urgency-first work dashboard", () => {
  const now = Date.parse("2026-12-18T12:00:00.000Z");
  it("classifies overdue and critical work above other signals", () => {
    expect(getWorkUrgency({ status: "in_progress", due_at: "2026-12-17T12:00:00.000Z" }, now)?.level).toBe("critical");
    expect(getWorkUrgency({ status: "open", priority: "critical" }, now)?.score).toBeGreaterThan(getWorkUrgency({ status: "blocked" }, now)!.score);
  });
  it("surfaces blocked and high-priority work with an explicit reason", () => {
    expect(getWorkUrgency({ status: "blocked" }, now)?.reason).toContain("terblokir");
    expect(getWorkUrgency({ status: "open", priority: "high" }, now)?.label).toBe("Prioritas tinggi");
  });
  it("surfaces work due within 24 hours but not ordinary low-priority work", () => {
    expect(getWorkUrgency({ status: "open", due_at: "2026-12-19T00:00:00.000Z" }, now)?.level).toBe("high");
    expect(getWorkUrgency({ status: "open", priority: "normal", due_at: "2026-12-25T00:00:00.000Z" }, now)).toBeNull();
  });
  it("suppresses completed, cancelled, rejected and closed tasks", () => {
    for (const status of ["completed", "resolved", "cancelled", "rejected", "closed"]) expect(getWorkUrgency({ status, priority: "critical" }, now)).toBeNull();
  });
  it("does not infer urgency from missing or invalid due dates", () => {
    expect(getWorkUrgency({ status: "open", due_at: "unknown", priority: "normal" }, now)).toBeNull();
    expect(getWorkUrgency({ status: "open", priority: "normal" }, now)).toBeNull();
  });
  it("keeps the visual priority section conditional and links to the authoritative queue", () => {
    const source = readFileSync("frontend/src/RoleDashboardPage.tsx", "utf8");
    expect(source).toContain("{urgentWorkItems.length > 0 && canViewWork");
    expect(source).toContain('to={item.id ? `/my-work#work-item-${encodeURIComponent(String(item.id))}` : \'/my-work\'}');
    const workPage = readFileSync("frontend/src/App.tsx", "utf8");
    expect(workPage).toContain('id={`work-item-${task.id}`}');
    expect(workPage).toContain("target?.scrollIntoView({ block: 'start' })");
    expect(workPage).toContain("onOpenTask={(taskProjectId: string, workItemId: string) =>");
    expect(workPage).toContain("navigate(`/my-work#work-item-${encodeURIComponent(workItemId)}`)");
    expect(workPage).toContain("onOpenTask(String(item.projectId), String(item.workItemId))");
    expect(workPage).toContain("item.workItemId && item.projectId");
    expect(workPage).toContain("onOpenProject={(nextProjectId: string, workItemId: string) =>");
    const adminPeople = readFileSync("frontend/src/AdminPeopleWorkCenter.tsx", "utf8");
    expect(adminPeople).toContain("onOpenProject(String(item.project_id), String(item.id))");
    expect(adminPeople).toContain("Buka tugas →");
    const adminCenter = readFileSync("frontend/src/AdminControlCenter.tsx", "utf8");
    const apiSource = readFileSync("src/index.ts", "utf8");
    const adminPortfolioStart = apiSource.indexOf('app.get("/api/v1/admin/portfolio-summary"');
    const adminPortfolioRoute = apiSource.slice(adminPortfolioStart, adminPortfolioStart + 5000);
    expect(adminPortfolioRoute).toContain("requireAuth, requireAdmin");
    expect(adminPortfolioRoute).toContain("wi.id,wi.project_id,p.name AS project_name");
    expect(adminPortfolioRoute).toContain("COALESCE(NULLIF(u.name,''),u.email) AS assignee_name");
    expect(adminPortfolioRoute).toContain("LEFT JOIN public.users u ON u.id=wi.assignee_user_id");
    expect(adminCenter).toContain("onOpenTask(String(t.project_id), String(t.id))");
    expect(adminCenter).toContain("Identitas Project/tugas belum lengkap");
    const roleDashboard = readFileSync("frontend/src/RoleDashboardPage.tsx", "utf8");
    expect(roleDashboard).toContain("onOpenTask={onOpenTask}");
    expect(workPage).toContain("setProjectId(taskProjectId); navigate(`/my-work#work-item-${encodeURIComponent(workItemId)}`)");
    expect(source).toContain("sourceFailed('workItems')");
  });
});
