import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../frontend/src/App.tsx", import.meta.url), "utf8");
const ui = readFileSync(new URL("../frontend/src/AdminPeopleWorkCenter.tsx", import.meta.url), "utf8");
const api = readFileSync(new URL("./index.ts", import.meta.url), "utf8");

describe("People & Work Center UI contract", () => {
  it("registers an Admin-gated navigation entry and route", () => {
    expect(app).toContain("AdminPeopleWorkCenter");
    expect(app).toContain("to: '/people-work'");
    expect(app).toContain("path=\"/people-work\"");
    expect(app).toContain("allowedKeys={['access']}");
  });

  it("renders a consolidated Person 360 profile from the admin-only endpoint", () => {
    expect(ui).toContain("People Directory");
    expect(ui).toContain("Person 360");
    expect(ui).toContain("/admin/users/");
    expect(ui).toContain("Keanggotaan proyek");
    expect(ui).toContain("PM governance");
    expect(ui).toContain("Pekerjaan yang ditugaskan");
    expect(api).toContain('app.get("/api/v1/admin/users/:userId/profile", requireAuth, requireAdmin');
  });

  it("uses the existing Admin portfolio aggregate for cross-project work monitoring", () => {
    expect(ui).toContain('get<Portfolio>("/admin/portfolio-summary")');
    expect(ui).toContain("Work Overview");
    expect(ui).toContain("Buka tugas →");
    expect(ui).toContain("onOpenProject(String(item.project_id), String(item.id))");
    expect(api).toContain('app.get("/api/v1/admin/portfolio-summary", requireAuth, requireAdmin');
  });

  it("labels project access accurately as membership and PM governance, not task assignment", () => {
    expect(app).toContain("Keanggotaan & PM");
    expect(app).toContain("Role Project · penunjukan PM");
    expect(app).not.toContain("Membership & penugasan");
  });

  it("does not expose unimplemented cross-project transfer or bypass project task authorization", () => {
    expect(ui).toContain("Transfer lintas proyek belum diaktifkan");
    expect(ui).not.toContain('action: "transfer"');
    expect(ui).not.toContain('patch("/admin/');
  });
});
