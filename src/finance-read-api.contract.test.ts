import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const API = readFileSync(join(process.cwd(), "src", "index.ts"), "utf8");

function routeBlock(start: string, end: string): string {
  const from = API.indexOf(start);
  if (from < 0) throw new Error(`Route start not found: ${start}`);
  const to = API.indexOf(end, from);
  if (to < 0) throw new Error(`Route boundary not found: ${end}`);
  return API.slice(from, to);
}

describe("Project-scoped Finance read APIs", () => {
  it("registers cost obligations read behind authentication and finance.view", () => {
    const block = routeBlock(
      'app.get("/api/v1/cost-obligations"',
      'app.get("/api/v1/project-profitability"',
    );
    expect(block).toContain("requireAuth");
    expect(block).toContain('requireProjectPermission(req, res, projectId, "finance.view")');
    expect(block).toContain("FROM public.cost_obligations");
    expect(block).toContain("WHERE project_id = $1::uuid");
    expect(block).toContain("ORDER BY created_at DESC, id DESC");
    expect(block).toContain("LIMIT 200");
    expect(block).not.toMatch(/(?:INSERT|UPDATE|DELETE)\s+INTO?\s+public\.cost_obligations/i);
  });

  it("returns only the stored profitability snapshot for the authorized Project", () => {
    const block = routeBlock(
      'app.get("/api/v1/project-profitability"',
      '// ============================================\n// Chart of accounts routes',
    );
    expect(block).toContain("requireAuth");
    expect(block).toContain('requireProjectPermission(req, res, projectId, "finance.view")');
    expect(block).toContain("FROM public.project_profitability");
    expect(block).toContain("WHERE project_id = $1::uuid");
    expect(block).toContain("LIMIT 1");
    expect(block).toContain("snapshotAvailable: rows.length === 1");
    expect(block).not.toMatch(/(?:INSERT|UPDATE|DELETE)\s+INTO?\s+public\.project_profitability/i);
    expect(block).not.toMatch(/realized_margin\s*=|forecast_margin\s*=/i);
  });

  it("validates required project scope before querying either Finance table", () => {
    for (const route of [
      'app.get("/api/v1/cost-obligations"',
      'app.get("/api/v1/project-profitability"',
    ]) {
      const start = API.indexOf(route);
      expect(start).toBeGreaterThanOrEqual(0);
      const block = API.slice(start, start + 2400);
      expect(block.indexOf("PROJECT_ID_REQUIRED")).toBeGreaterThanOrEqual(0);
      expect(block.indexOf("requireProjectPermission")).toBeGreaterThan(block.indexOf("PROJECT_ID_REQUIRED"));
      expect(block.indexOf("req.db.query")).toBeGreaterThan(block.indexOf("requireProjectPermission"));
    }
  });
});
