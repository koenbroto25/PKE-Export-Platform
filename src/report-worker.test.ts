import { describe, expect, it, vi } from "vitest";
import { processReportRun, ReportWorkerError } from "./report-worker.js";

const runId = "11111111-1111-4111-8111-111111111111";
const projectId = "22222222-2222-4222-8222-222222222222";
const queuedRun = { id: runId, project_id: projectId, template_id: "tpl-daily-ops", template_version: 1, cutoff_at: "2026-12-15T00:00:00Z", status: "queued", file_reference: null };

function setup() {
  const statements: string[] = [];
  const db = { query: vi.fn(async (sql: string, params: unknown[] = []) => {
    statements.push(sql);
    if (sql.includes("SELECT id, project_id, template_id")) return { rows: [queuedRun] };
    if (sql.includes("SET status = 'processing'")) return { rows: [queuedRun] };
    if (sql.includes("FROM public.projects")) return { rows: [{ id: projectId, name: "SD Project", status: "active", target_quantity: "100", settlement_unit: "MT" }] };
    if (sql.includes("FROM public.truck_trips")) return { rows: [{ status: "delivered", count: 3 }, { status: "in_transit", count: 1 }] };
    if (sql.includes("SET status='completed'")) return { rows: [{ id: runId }] };
    if (sql.includes("SET status='failed'")) return { rows: [] };
    return { rows: [] };
  }) };
  const storage = { uploadObject: vi.fn(async (key: string, _mime: string, body: Buffer, sha: string) => ({ objectKey: key, size: body.length, sha256: sha })) };
  return { db, storage, statements };
}

describe("Project-scoped report worker", () => {
  it("claims a queued run, renders a CSV, verifies private storage, and finalizes it", async () => {
    const { db, storage, statements } = setup();
    const result = await processReportRun(db, storage, runId, projectId);
    expect(result).toMatchObject({ id: runId, status: "completed", fileReference: `reports/${projectId}/${runId}.csv`, idempotentReplay: false });
    expect(result.size).toBeGreaterThan(0);
    expect(result.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(storage.uploadObject).toHaveBeenCalledOnce();
    expect(statements.some(s => s.includes("SET status='completed'"))).toBe(true);
  });

  it("returns a completed run idempotently without uploading a second artifact", async () => {
    const { db, storage } = setup();
    db.query.mockImplementationOnce(async () => ({ rows: [{ ...queuedRun, status: "completed", file_reference: "reports/existing.csv" }] }));
    const result = await processReportRun(db, storage, runId, projectId);
    expect(result).toMatchObject({ status: "completed", fileReference: "reports/existing.csv", idempotentReplay: true });
    expect(storage.uploadObject).not.toHaveBeenCalled();
  });

  it("reclaims a processing run only after the 15-minute stale lease expires", async () => {
    const { db, storage } = setup();
    db.query.mockImplementationOnce(async () => ({ rows: [{
      ...queuedRun,
      status: "processing",
      data_freshness: new Date(Date.now() - 16 * 60 * 1000).toISOString(),
    }] }));
    const result = await processReportRun(db, storage, runId, projectId);
    expect(result.status).toBe("completed");
    expect(storage.uploadObject).toHaveBeenCalledOnce();
  });

  it("does not steal a report run while its processing lease is fresh", async () => {
    const { db, storage } = setup();
    db.query.mockImplementationOnce(async () => ({ rows: [{
      ...queuedRun,
      status: "processing",
      data_freshness: new Date().toISOString(),
    }] }));
    await expect(processReportRun(db, storage, runId, projectId)).rejects.toMatchObject({ statusCode: 409, code: "REPORT_RUN_NOT_PROCESSABLE" });
    expect(storage.uploadObject).not.toHaveBeenCalled();
  });

  it("fails closed when a report belongs to another Project", async () => {
    const { db, storage } = setup();
    db.query.mockImplementationOnce(async () => ({ rows: [] }));
    await expect(processReportRun(db, storage, runId, projectId)).rejects.toMatchObject({ statusCode: 404, code: "REPORT_RUN_NOT_FOUND" });
    expect(storage.uploadObject).not.toHaveBeenCalled();
  });

  it("marks the run failed when private upload fails so an authorized retry can resume", async () => {
    const { db, storage, statements } = setup();
    storage.uploadObject.mockRejectedValueOnce(new Error("provider private detail"));
    await expect(processReportRun(db, storage, runId, projectId)).rejects.toMatchObject({ statusCode: 500, code: "REPORT_PROCESSING_FAILED" });
    expect(statements.some(s => s.includes("SET status='failed'"))).toBe(true);
  });

  it("rejects malformed identifiers before querying storage or the database", async () => {
    const { db, storage } = setup();
    await expect(processReportRun(db, storage, "bad", projectId)).rejects.toMatchObject({ statusCode: 400, code: "INVALID_REPORT_SCOPE" });
    expect(db.query).not.toHaveBeenCalled();
    expect(storage.uploadObject).not.toHaveBeenCalled();
  });
});
