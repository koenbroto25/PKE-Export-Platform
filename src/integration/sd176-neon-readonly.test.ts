import express from "express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Pool, type PoolClient } from "pg";
import { registerDemoApiRoutes } from "../demo/routes.ts";
import { resetDemoState } from "../demo/store.ts";
import { mapSd176ScenarioToManualTrial } from "../demo/sd176-api-adapter.ts";

const DATABASE_URL = process.env.DATABASE_URL;
let pool: Pool;
let client: PoolClient;
let server: any;
let baseUrl = "";
let scenario: any;

async function request(path: string, init: RequestInit = {}) {
  const response = await fetch(baseUrl + path, {
    ...init,
    headers: { ...(init.headers || {}), ...(init.body ? { "content-type": "application/json" } : {}) },
  });
  const body = await response.json().catch(() => null);
  return { status: response.status, body };
}
async function login(role: string) {
  const result = await request("/api/v1/demo/login", { method: "POST", body: JSON.stringify({ role }) });
  expect(result.status, "Manual Trial login " + role).toBe(200);
  return result.body.token as string;
}
function auth(token: string, init: RequestInit = {}): RequestInit {
  return { ...init, headers: { ...(init.headers || {}), authorization: `Bearer ${token}` } };
}

describe("SD-176 live Neon-to-Manual-Trial integration (read-only source)", () => {
  beforeAll(async () => {
    if (!DATABASE_URL) throw new Error("DATABASE_URL is required; run npm run test:integration after the single-Production-branch preflight.");
    pool = new Pool({ connectionString: DATABASE_URL, max: 1, connectionTimeoutMillis: 15000 });
    client = await pool.connect();
    await client.query("BEGIN READ ONLY");
    const result = await client.query(
      "SELECT scenario_code, project_id, simulation_only, scenario_status, assumptions FROM public.p17b_logistics_simulation_scenarios WHERE scenario_code = $1 ORDER BY scenario_code",
      ["SD-176-ALL-MODULES"],
    );
    expect(result.rowCount).toBe(1);
    scenario = result.rows[0];

    const app = express();
    app.use(express.json());
    registerDemoApiRoutes(app);
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const address = server.address();
    baseUrl = `http://127.0.0.1:${address.port}`;
  }, 30000);

  afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    if (client) {
      try { await client.query("ROLLBACK"); } finally { client.release(); }
    }
    if (pool) await pool.end();
  });

  it("exposes exactly the approved SD-176 simulation row and no other catalog records", async () => {
    const visible = await client.query(
      "SELECT scenario_code, simulation_only, scenario_status FROM public.p17b_logistics_simulation_scenarios ORDER BY scenario_code",
    );
    expect(visible.rows).toEqual([{
      scenario_code: "SD-176-ALL-MODULES",
      simulation_only: true,
      scenario_status: "simulation",
    }]);
    expect(scenario.assumptions.module_coverage).toHaveLength(23);
    expect(Object.keys(scenario.assumptions.module_data)).toHaveLength(23);
    expect(scenario.assumptions.backtest_cases).toHaveLength(20);
    expect(scenario.assumptions.safety_guards.no_payment_execution).toBe(true);
    expect(scenario.assumptions.operational_approval).toBe(false);
  });

  it("maps the live Neon JSON into Manual Trial APIs without writing to Neon", async () => {
    resetDemoState();
    const sd = mapSd176ScenarioToManualTrial(scenario);
    expect(sd).toMatchObject({
      sourceScenario: "SD-176-ALL-MODULES",
      projectId: "DEMO-PROJECT-0001",
      inventory: { lotId: "SD-LOT-001", availableMt: 4920, reservedMt: 4800 },
      shipment: { shipmentId: "SD-SHIP-001", allocatedMt: 4785, shippedMt: 4785 },
      loading: { ticketId: "SD-LOAD-TICKET-001", acceptedMt: 4785 },
      accounting: { debit: 75603000, credit: 75603000, reference: "SD-JE-001" },
    });

    const admin = await login("admin");
    const post = (path: string, body: any) => request(path, auth(admin, { method: "POST", body: JSON.stringify(body) }));
    const profile = await request(`/api/v1/projects/${sd.projectId}/operating-profile`, auth(admin, {
      method: "PUT",
      body: JSON.stringify({ originPksId: sd.supplier.pksId, destinationPortId: sd.port.portId, productCode: "SD-PKE", targetQuantityMt: sd.supplier.capacityMt }),
    }));
    expect(profile.status).toBe(200);

    const inventory = await login("inventory_controller");
    const lot = await request("/api/v1/inventory-lots", auth(inventory, {
      method: "POST",
      body: JSON.stringify({ projectId: sd.projectId, lotCode: sd.inventory.lotId, quantityMt: sd.inventory.availableMt }),
    }));
    expect(lot.status, JSON.stringify(lot.body)).toBe(201);

    const shippingAgent = await login("shipping_agent");
    const shipment = await request("/api/v1/shipments", auth(shippingAgent, {
      method: "POST",
      body: JSON.stringify({ projectId: sd.projectId, shipmentCode: sd.shipment.shipmentId, quantityMt: sd.shipment.shippedMt, unit: "MT" }),
    }));
    expect(shipment.status, JSON.stringify(shipment.body)).toBe(201);
    const allocation = await request("/api/v1/shipment-allocations", auth(inventory, {
      method: "POST",
      body: JSON.stringify({ projectId: sd.projectId, lotId: lot.body.inventoryLot.id, shipmentId: shipment.body.shipment.id, quantityMt: sd.shipment.allocatedMt }),
    }));
    expect(allocation.status, JSON.stringify(allocation.body)).toBe(201);
    expect(allocation.body.shipmentAllocation.quantity_mt).toBe(sd.loading.acceptedMt);

    expect((await post("/api/v1/fx-rates", { currencyCode: "USD", rate: sd.fx.rate })).status).toBe(201);
    expect((await post("/api/v1/fx-exposure", { projectId: sd.projectId, currencyCode: "USD", amount: sd.fx.exposureAmount })).status).toBe(201);

    const entry = await request("/api/v1/journal-entries", auth(admin, {
      method: "POST",
      body: JSON.stringify({ projectId: sd.projectId, description: "SD-176 balanced synthetic journal", reference: sd.accounting.reference, currencyCode: "IDR" }),
    }));
    expect(entry.status).toBe(201);
    const debit = await request(`/api/v1/journal-entries/${entry.body.journalEntry.id}/lines`, auth(admin, {
      method: "POST", body: JSON.stringify({ accountCode: "1100", debit: sd.accounting.debit, credit: 0, memo: "SD-176 debit" }),
    }));
    const credit = await request(`/api/v1/journal-entries/${entry.body.journalEntry.id}/lines`, auth(admin, {
      method: "POST", body: JSON.stringify({ accountCode: "4100", debit: 0, credit: sd.accounting.credit, memo: "SD-176 credit" }),
    }));
    expect(debit.status).toBe(201);
    expect(credit.status).toBe(201);
    const posted = await request(`/api/v1/journal-entries/${entry.body.journalEntry.id}/post`, auth(admin, { method: "POST", body: "{}" }));
    expect(posted.status).toBe(200);

    const requirement = await post("/api/v1/project-export-document-requirements", {
      projectId: sd.projectId, documentCode: "SD-COA-001", documentName: "SD Synthetic Certificate of Analysis",
    });
    expect(requirement.status).toBe(201);
    const document = await post("/api/v1/project-export-documents", {
      projectId: sd.projectId, projectRequirementId: requirement.body.projectExportDocumentRequirement.id, fileName: sd.documents.fileName,
    });
    expect(document.status).toBe(201);
    expect(document.body.projectExportDocument.binary_transfer_status).toBe("not_uploaded_demo");

    const source = await post("/api/v1/regulatory-sources", {
      title: sd.regulatory.sourceId, countryCode: "CN", sourceUrl: "https://example.invalid/SD-REG-SOURCE-001",
    });
    expect(source.status).toBe(201);
    const compliance = await post("/api/v1/compliance-check", { projectId: sd.projectId });
    expect(compliance.status).toBe(200);
    expect(compliance.body.complianceResult.compliant).toBe(null);

    const workflow = await post("/api/v1/workflows", {
      projectId: sd.projectId, name: sd.workflow.id, steps: [{ name: "SD-176 PM review" }, { name: "SD-176 independent checker" }],
    });
    expect(workflow.status).toBe(201);
    expect(workflow.body.workflow.status).toBe("draft");

    const binary = await request("/api/v1/storage/presigned-upload", auth(admin, {
      method: "POST", body: JSON.stringify({ projectId: sd.projectId, filename: sd.documents.fileName }),
    }));
    expect(binary.status).toBe(501);
    const payment = await request("/api/v1/payment-instructions", auth(admin, {
      method: "POST", body: JSON.stringify({ projectId: sd.projectId, amount: 1 }),
    }));
    expect(payment.status).toBe(503);
    expect(payment.body.code).toBe("PAYMENT_UNAVAILABLE");
  });
});
