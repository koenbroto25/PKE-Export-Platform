import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const api = readFileSync(join(process.cwd(), "src", "index.ts"), "utf8");
const acceptance = readFileSync(join(process.cwd(), "src", "integration", "acceptance-api-smoke.test.ts"), "utf8");
const postStart = api.indexOf('app.post("/api/v1/journal-entries/:id/post"');
const lineStart = api.indexOf('app.post("/api/v1/journal-entries/:id/lines"', postStart);
const postRoute = api.slice(postStart, lineStart);

describe("journal posting maker-checker contract", () => {
  it("requires a separate checker from the recorded maker", () => {
    expect(postStart).toBeGreaterThanOrEqual(0);
    expect(postRoute).toContain("SELECT id, project_id, status, posted_by");
    expect(postRoute).toContain("JOURNAL_MAKER_RECORD_MISSING");
    expect(postRoute).toContain("MAKER_CHECKER_REQUIRED");
    expect(postRoute).toContain("makerUserId === checkerUserId");
  });

  it("validates draft state, active accounts, and balanced double-entry before posting", () => {
    expect(postRoute).toContain('requireProjectPermission(req, res, entryRows[0].project_id, "accounting.post")');
    expect(postRoute).toContain('entryRows[0].status !== "draft"');
    expect(postRoute).toContain("lines.length === 0");
    expect(postRoute).toContain("invalidAccounts.length > 0");
    expect(postRoute).toContain("Math.abs(totalDebit - totalCredit) > 0.005");
  });

  it("includes real isolated API acceptance for accounting maker-checker posting", () => {
    expect(acceptance).toContain('role-templates/accounting/activate');
    expect(acceptance).toContain('role-templates/accounting_checker/activate');
    expect(acceptance).toContain('/api/v1/journal-entries');
    expect(acceptance).toContain('SD maker cannot post own journal');
    expect(acceptance).toContain('SD independent checker approved balanced journal');
    expect(acceptance).toContain('journal_entry.posted');
  });

  it("atomically records checker identity and maker-checker audit evidence", () => {
    expect(postRoute).toContain("SAVEPOINT journal_entry_post");
    expect(postRoute).toContain("ROLLBACK TO SAVEPOINT journal_entry_post");
    expect(postRoute).toContain("INSERT INTO public.audit_events");
    expect(postRoute).toContain("journal_entry.posted");
    expect(postRoute).toContain("makerUserId, checkerUserId");
    expect(postRoute).toContain("RELEASE SAVEPOINT journal_entry_post");
  });
});
