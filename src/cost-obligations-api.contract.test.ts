import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const api = readFileSync(join(process.cwd(), "src", "index.ts"), "utf8");
const getStart = api.indexOf('app.get("/api/v1/cost-obligations"');
const createStart = api.indexOf('app.post("/api/v1/cost-obligations"', getStart);
const reviewStart = api.indexOf('app.patch("/api/v1/cost-obligations/:obligationId/review"', createStart);
const profitabilityStart = api.indexOf('app.get("/api/v1/project-profitability"', reviewStart);
const getRoute = api.slice(getStart, createStart);
const createRoute = api.slice(createStart, reviewStart);
const reviewRoute = api.slice(reviewStart, profitabilityStart);

describe("cost obligation maker-checker lifecycle", () => {
  it("reads Project-scoped obligations with currency labels and bounded result size", () => {
    expect(getStart).toBeGreaterThanOrEqual(0);
    expect(getRoute).toContain('"finance.view"');
    expect(getRoute).toContain("JOIN public.currencies c ON c.id = co.currency_id");
    expect(getRoute).toContain("c.code AS currency_code");
    expect(getRoute).toContain("LIMIT 200");
  });

  it("creates only a draft with validated values and a durable maker audit event", () => {
    expect(createStart).toBeGreaterThanOrEqual(0);
    expect(createRoute).toContain('"finance.create"');
    expect(createRoute).toContain("quantity <= 0");
    expect(createRoute).toContain("unitPrice < 0");
    expect(createRoute).toContain("estimatedTotal < 0");
    expect(createRoute).toContain("exchangeRate <= 0");
    expect(createRoute).toContain("approval_status");
    expect(createRoute).toContain("'draft'");
    expect(createRoute).toContain("created_by");
    expect(createRoute).toContain("SAVEPOINT cost_obligation_create");
    expect(createRoute).toContain("INSERT INTO public.audit_events");
    expect(createRoute).toContain("cost_obligation.created");
    expect(createRoute).toContain("ROLLBACK TO SAVEPOINT cost_obligation_create");
  });

  it("requires a different Finance checker and a documented approval or rejection", () => {
    expect(reviewStart).toBeGreaterThanOrEqual(0);
    expect(reviewRoute).toContain('"finance.view"');
    expect(reviewRoute).toContain('"finance.update"');
    expect(reviewRoute).toContain('new Set(["approved", "rejected"])');
    expect(reviewRoute).toContain("note.length < 5");
    expect(reviewRoute).toContain("makerUserId === checkerUserId");
    expect(reviewRoute).toContain("MAKER_CHECKER_REQUIRED");
    expect(reviewRoute).toContain('current.approval_status !== "draft"');
    expect(reviewRoute).toContain("SAVEPOINT cost_obligation_review");
    expect(reviewRoute).toContain("cost_obligation.approved");
    expect(reviewRoute).toContain("cost_obligation.rejected");
    expect(reviewRoute).toContain("INSERT INTO public.audit_events");
    expect(reviewRoute).toContain("ROLLBACK TO SAVEPOINT cost_obligation_review");
  });

  it("does not auto-post approved obligations into the general ledger", () => {
    expect(createRoute + reviewRoute).not.toContain("INSERT INTO public.journal_entries");
    expect(createRoute + reviewRoute).not.toContain("UPDATE public.journal_entries");
  });
});
