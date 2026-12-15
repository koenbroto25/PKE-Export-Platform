import { createHash } from "node:crypto";

type QueryResult = { rows: any[] };
type ReportDb = { query(sql: string, params?: unknown[]): Promise<QueryResult> };
type ReportStorage = {
  uploadObject(objectKey: string, mimeType: string, body: Buffer, expectedSha256: string): Promise<{ objectKey: string; size: number; sha256: string; etag?: string }>;
};

export class ReportWorkerError extends Error {
  readonly statusCode: number;
  readonly code: string;
  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = "ReportWorkerError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const text = value instanceof Date ? value.toISOString() : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(rows: Array<[string, string, unknown]>): string {
  return [["section", "field", "value"], ...rows].map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

export async function processReportRun(
  db: ReportDb,
  storage: ReportStorage,
  runId: string,
  projectId: string,
): Promise<{ id: string; status: "completed"; fileReference: string; size: number; sha256: string; idempotentReplay: boolean }> {
  if (!UUID.test(runId) || !UUID.test(projectId)) {
    throw new ReportWorkerError(400, "INVALID_REPORT_SCOPE", "Valid report and Project identifiers are required.");
  }

  const { rows: initialRows } = await db.query(
    `SELECT id, project_id, template_id, template_version, cutoff_at, status, file_reference, data_freshness
       FROM public.report_runs
      WHERE id = $1::uuid AND project_id = $2::uuid
      LIMIT 1`,
    [runId, projectId],
  );
  const initial = initialRows[0];
  if (!initial) throw new ReportWorkerError(404, "REPORT_RUN_NOT_FOUND", "Report run was not found in this Project.");
  if (initial.status === "completed" && typeof initial.file_reference === "string" && initial.file_reference.trim()) {
    return { id: runId, status: "completed", fileReference: initial.file_reference, size: 0, sha256: "", idempotentReplay: true };
  }
  const staleProcessing = initial.status === "processing" &&
    Number.isFinite(Date.parse(String(initial.data_freshness || ""))) &&
    Date.parse(String(initial.data_freshness)) < Date.now() - 15 * 60 * 1000;
  if (!["queued", "failed"].includes(String(initial.status)) && !staleProcessing || initial.file_reference) {
    throw new ReportWorkerError(409, "REPORT_RUN_NOT_PROCESSABLE", "Report run is already being processed or has an invalid state.");
  }

  const { rows: claimedRows } = await db.query(
    `UPDATE public.report_runs
        SET status = 'processing',
            report_payload = jsonb_build_object('workerState','processing','startedAt',now()),
            data_freshness = now()
      WHERE id = $1::uuid AND project_id = $2::uuid
        AND (status IN ('queued','failed') OR (status='processing' AND data_freshness < now() - interval '15 minutes'))
        AND NULLIF(btrim(file_reference),'') IS NULL
      RETURNING id, project_id, template_id, template_version, cutoff_at`,
    [runId, projectId],
  );
  const run = claimedRows[0];
  if (!run) {
    const { rows } = await db.query(
      "SELECT status, file_reference FROM public.report_runs WHERE id=$1::uuid AND project_id=$2::uuid LIMIT 1",
      [runId, projectId],
    );
    if (rows[0]?.status === "completed" && rows[0]?.file_reference) {
      return { id: runId, status: "completed", fileReference: rows[0].file_reference, size: 0, sha256: "", idempotentReplay: true };
    }
    throw new ReportWorkerError(409, "REPORT_RUN_CLAIMED", "Another worker has claimed this report run.");
  }

  try {
    const { rows: projectRows } = await db.query(
      "SELECT id, name, status, target_quantity, settlement_unit FROM public.projects WHERE id=$1::uuid LIMIT 1",
      [projectId],
    );
    const project = projectRows[0];
    if (!project) throw new ReportWorkerError(404, "REPORT_PROJECT_NOT_FOUND", "Report Project was not found.");
    const records: Array<[string, string, unknown]> = [
      ["report", "template_id", run.template_id],
      ["report", "template_version", run.template_version],
      ["report", "cutoff_at", run.cutoff_at],
      ["report", "generated_at", new Date().toISOString()],
      ["project", "project_id", project.id],
      ["project", "name", project.name],
      ["project", "status", project.status],
      ["project", "target_quantity", project.target_quantity],
      ["project", "settlement_unit", project.settlement_unit],
    ];

    if (run.template_id === "tpl-daily-ops") {
      const { rows } = await db.query(
        "SELECT status, COUNT(*)::int AS count FROM public.truck_trips WHERE project_id=$1::uuid GROUP BY status ORDER BY status",
        [projectId],
      );
      for (const row of rows) records.push(["truck_trips", String(row.status ?? "unknown"), row.count]);
    } else if (run.template_id === "tpl-weekly-rab") {
      const { rows } = await db.query(
        "SELECT description, category, amount FROM public.rab WHERE project_id=$1::uuid AND is_active=true ORDER BY created_at DESC LIMIT 1000",
        [projectId],
      );
      for (const row of rows) records.push(["rab", String(row.description ?? row.category ?? "item"), row.amount]);
    } else if (run.template_id === "tpl-financial-report") {
      const { rows: obligations } = await db.query(
        `SELECT cost_category, cost_subcategory, description, estimated_total, approval_status, planned_date
           FROM public.cost_obligations
          WHERE project_id=$1::uuid
          ORDER BY created_at DESC LIMIT 1000`,
        [projectId],
      );
      for (const row of obligations) records.push(["cost_obligation", String(row.description ?? row.cost_category ?? "item"), JSON.stringify({
        category: row.cost_category, subcategory: row.cost_subcategory, estimate: row.estimated_total,
        approvalStatus: row.approval_status, plannedDate: row.planned_date,
      })]);
      const { rows: snapshots } = await db.query(
        `SELECT snapshot_date, contract_revenue, accepted_revenue, accrued_expenses,
                accounts_payable, accounts_receivable, realized_margin, forecast_margin,
                fx_exposure, is_realized
           FROM public.project_profitability WHERE project_id=$1::uuid LIMIT 1`,
        [projectId],
      );
      if (snapshots[0]) {
        for (const [key, value] of Object.entries(snapshots[0])) records.push(["profitability_snapshot", key, value]);
      } else {
        records.push(["profitability_snapshot", "availability", "not_available"]);
      }
    } else if (run.template_id === "tpl-buyer-progress") {
      const { rows } = await db.query(
        `SELECT shipment_code, status, quantity, unit_code, planned_departure_at, planned_arrival_at
           FROM public.shipments WHERE project_id=$1::uuid ORDER BY created_at DESC LIMIT 1000`,
        [projectId],
      );
      for (const row of rows) records.push(["shipment", String(row.shipment_code), JSON.stringify({
        status: row.status, quantity: row.quantity, unit: row.unit_code,
        plannedDepartureAt: row.planned_departure_at, plannedArrivalAt: row.planned_arrival_at,
      })]);
    } else {
      throw new ReportWorkerError(422, "REPORT_TEMPLATE_UNSUPPORTED", "The selected report template is not supported by this worker.");
    }

    const csv = Buffer.from(toCsv(records), "utf8");
    const sha256 = createHash("sha256").update(csv).digest("hex");
    const objectPrefix = process.env.PKE_ACCEPTANCE_TEST_MODE === "true" ? "acceptance/reports" : "reports";
    const objectKey = `${objectPrefix}/${projectId}/${runId}.csv`;
    const stored = await storage.uploadObject(objectKey, "text/csv", csv, sha256);
    const metadata = {
      format: "csv",
      mimeType: "text/csv",
      size: stored.size,
      sha256: stored.sha256,
      rowCount: records.length,
      generatedAt: new Date().toISOString(),
      workerVersion: 1,
    };
    const { rows: completedRows } = await db.query(
      `UPDATE public.report_runs
          SET status='completed', file_reference=$3::text,
              report_payload=$4::jsonb, data_freshness=now()
        WHERE id=$1::uuid AND project_id=$2::uuid AND status='processing'
        RETURNING id`,
      [runId, projectId, objectKey, JSON.stringify(metadata)],
    );
    if (completedRows.length !== 1) {
      throw new ReportWorkerError(409, "REPORT_RUN_FINALIZE_CONFLICT", "Report artifact was stored but the report run could not be finalized.");
    }
    return { id: runId, status: "completed", fileReference: objectKey, size: stored.size, sha256: stored.sha256, idempotentReplay: false };
  } catch (error) {
    await db.query(
      `UPDATE public.report_runs
          SET status='failed',
              report_payload=jsonb_build_object('workerState','failed','errorCode',$3::text,'failedAt',now()),
              data_freshness=now()
        WHERE id=$1::uuid AND project_id=$2::uuid AND status='processing'`,
      [runId, projectId, error instanceof ReportWorkerError ? error.code : "REPORT_PROCESSING_FAILED"],
    ).catch(() => undefined);
    if (error instanceof ReportWorkerError) throw error;
    throw new ReportWorkerError(500, "REPORT_PROCESSING_FAILED", "Report generation or private storage verification failed.");
  }
}
