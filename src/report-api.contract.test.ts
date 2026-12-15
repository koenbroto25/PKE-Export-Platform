import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const api = readFileSync(join(process.cwd(), "src", "index.ts"), "utf8");
const processStart = api.indexOf('app.post("/api/v1/reports/runs/:runId/process"');
const downloadStart = api.indexOf('app.get("/api/v1/reports/runs/:runId/download"', processStart);
const nextRoute = api.indexOf('app.post("/api/v1/notifications"', downloadStart);
const processRoute = api.slice(processStart, downloadStart);
const downloadRoute = api.slice(downloadStart, nextRoute);

describe("Project report worker API boundary", () => {
  it("requires authenticated Project report permissions and requester ownership before processing", () => {
    expect(processStart).toBeGreaterThanOrEqual(0);
    expect(processRoute).toContain("requireAuth");
    expect(processRoute).toContain('"reports.view"');
    expect(processRoute).toContain('"reports.create"');
    expect(processRoute).toContain("requested_by");
    expect(processRoute).toContain("REPORT_RUN_OWNER_REQUIRED");
    expect(processRoute).toContain('"finance.view"');
    expect(processRoute).toContain('"shipping.view"');
  });

  it("delegates processing to the report worker and returns only normalized worker errors", () => {
    expect(processRoute).toContain("processReportRun(req.db, privateStorage, runId, projectId)");
    expect(processRoute).toContain("ReportWorkerError");
    expect(processRoute).toContain("internalServerErrorPayload()");
    expect(processRoute).not.toContain("error.message ||");
  });

  it("allows downloads only for a completed same-Project artifact with reports.view permission", () => {
    expect(downloadStart).toBeGreaterThanOrEqual(0);
    expect(downloadRoute).toContain("requireAuth");
    expect(downloadRoute).toContain('"reports.view"');
    expect(downloadRoute).toContain("WHERE id=$1::uuid AND project_id=$2::uuid");
    expect(downloadRoute).toContain('rows[0].status !== "completed"');
    expect(downloadRoute).toContain("REPORT_ARTIFACT_NOT_READY");
    expect(downloadRoute).toContain("privateStorage.presignedDownload(rows[0].file_reference)");
    expect(downloadRoute).toContain("internalServerErrorPayload()");
  });
});
