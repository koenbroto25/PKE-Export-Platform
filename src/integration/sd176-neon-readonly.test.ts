import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Pool, type PoolClient } from "pg";

const DATABASE_URL = process.env.DATABASE_URL;
let pool: Pool;
let client: PoolClient;
let scenario: any;

describe("SD-176 Neon read-only source integration", () => {
  beforeAll(async () => {
    if (!DATABASE_URL) throw new Error("DATABASE_URL is required; use npm run test:integration so the single-Production-branch preflight runs first.");
    pool = new Pool({ connectionString: DATABASE_URL, max: 1, connectionTimeoutMillis: 15000 });
    client = await pool.connect();
    await client.query("BEGIN READ ONLY");
    const result = await client.query(
      "SELECT scenario_code, simulation_only, scenario_status, assumptions FROM public.p17b_logistics_simulation_scenarios WHERE scenario_code = $1",
      ["SD-176-ALL-MODULES"],
    );
    expect(result.rowCount).toBe(1);
    scenario = result.rows[0];
  }, 20000);

  afterAll(async () => {
    if (client) {
      try { await client.query("ROLLBACK"); } finally { client.release(); }
    }
    if (pool) await pool.end();
  });

  it("loads the exact persisted SD-176 record and rejects non-simulation payloads", () => {
    expect(scenario).toMatchObject({
      scenario_code: "SD-176-ALL-MODULES",
      simulation_only: true,
      scenario_status: "simulation",
    });
    expect(scenario.assumptions).toMatchObject({
      scenario_code: "SD-176-ALL-MODULES",
      simulation_only: true,
      operational_approval: false,
      safety_guards: {
        no_payment_execution: true,
        no_real_auth_identity: true,
        no_live_provider_claims: true,
        no_operational_approval: true,
        no_real_document_claims: true,
      },
    });
  });

  it("validates all 23 persisted module groups and the 20 expected backtest cases", () => {
    const data = scenario.assumptions.module_data;
    const coverage: string[] = scenario.assumptions.module_coverage;
    expect(Object.keys(data)).toHaveLength(23);
    expect(coverage).toHaveLength(23);
    expect(new Set(coverage).size).toBe(23);
    expect(coverage.every((key) => Object.hasOwn(data, key))).toBe(true);
    expect(scenario.assumptions.backtest_cases).toHaveLength(20);
    expect(scenario.assumptions.backtest_cases.every((item: any) => /^SD-CASE-\\d{3}$/.test(item.id))).toBe(true);

    const identifierValues: string[] = [];
    const visit = (value: any, key = "") => {
      if (Array.isArray(value)) return value.forEach((item) => visit(item, key));
      if (value && typeof value === "object") return Object.entries(value).forEach(([childKey, child]) => visit(child, childKey));
      if (typeof value === "string" && /(^id$|_id$|_ids$|_key$|_code$|_object_key$)/i.test(key)) identifierValues.push(value);
    };
    visit(data);
    expect(identifierValues.length).toBeGreaterThan(50);
    expect(identifierValues.filter((value) => !value.startsWith("SD-"))).toEqual([]);
  });

  it("projects source quantities into the existing Manual Trial API vertical-slice contract", () => {
    const d = scenario.assumptions.module_data;
    const projection = {
      projectId: d.shipment.project_id,
      inventory: { lotId: d.inventory_warehouse.lot_id, availableMt: d.inventory_warehouse.available_mt },
      shipment: { shipmentId: d.shipment.shipment_id, allocatedMt: d.shipment.allocated_mt, shippedMt: d.shipment.shipped_mt },
      loading: { ticketId: d.loading.ticket_id, acceptedMt: d.loading.accepted_mt },
      fx: { rateId: d.fx_management.fx_rate_id, rate: d.fx_management.rate, exposureId: d.fx_management.exposure_id, amount: d.fx_management.exposure_amount },
      accounting: { journalEntryId: d.accounting.journal_entry_id, debit: d.accounting.debit_total, credit: d.accounting.credit_total },
      documents: { requirementSetId: d.export_documents.requirement_set_id, documentIds: d.export_documents.document_ids },
      regulatory: { sourceId: d.regulatory_compliance.source_id, verified: false },
      workflow: { workflowId: d.workflow_audit_notifications.workflow_id },
    };

    expect(projection).toMatchObject({
      projectId: "SD-PROJECT-001",
      inventory: { lotId: "SD-LOT-001", availableMt: 4920 },
      shipment: { shipmentId: "SD-SHIP-001", allocatedMt: 4785, shippedMt: 4785 },
      loading: { ticketId: "SD-LOAD-TICKET-001", acceptedMt: 4785 },
      fx: { rateId: "SD-FX-RATE-001", rate: 15800, exposureId: "SD-FX-EXPOSURE-001", amount: 478500 },
      accounting: { journalEntryId: "SD-JE-001", debit: 75603000, credit: 75603000 },
      documents: { requirementSetId: "SD-DOC-REQ-001" },
      regulatory: { sourceId: "SD-REG-SOURCE-001", verified: false },
      workflow: { workflowId: "SD-WORKFLOW-001" },
    });
    expect(projection.documents.documentIds).toHaveLength(5);
    expect(projection.accounting.debit).toBe(projection.accounting.credit);
    expect(d.settlement.payment_execution).toBe(false);
    expect(d.finance_budget.payment_execution).toBe("out_of_scope");
  });
});
