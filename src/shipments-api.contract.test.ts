import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const api = readFileSync(join(process.cwd(), "src", "index.ts"), "utf8");
const ui = readFileSync(join(process.cwd(), "frontend", "src", "P17WorkflowActions.tsx"), "utf8");
const routeStart = api.indexOf('app.post("/api/v1/projects/:projectId/shipments"');
const routeEnd = api.indexOf('// Shipment allocations (P06)', routeStart);
const route = api.slice(routeStart, routeEnd);
const handlerStart = ui.indexOf("const submitShipment=");
const handlerEnd = ui.indexOf("const submitVoyage=", handlerStart);
const handler = ui.slice(handlerStart, handlerEnd);

describe("Project shipment creation contract", () => {
  it("validates shipment identity, positive quantity, units, optional references and schedule", () => {
    expect(routeStart).toBeGreaterThanOrEqual(0);
    expect(route).toContain("requireAuth");
    expect(route).toContain("INVALID_SHIPMENT_INPUT");
    expect(route).toContain("quantity <= 0");
    expect(route).toContain("INVALID_SHIPMENT_DATES");
    expect(route).toContain("contractReference.length > 160");
  });

  it("requires Project shipping permission and validates active Project scope", () => {
    expect(route).toContain('requireProjectPermission(req, res, projectId, "shipping.create")');
    expect(route).toContain("FROM projects WHERE id = $1::uuid AND is_active = true");
    expect(route).toContain("Voyage does not belong to this Project");
    expect(route).toContain("project_pks_site_participation");
    expect(route).toContain("Destination port must be active and verified");
  });

  it("returns a stable shipment envelope for create and exact replay, and rejects conflicting reuse", () => {
    expect(route).toContain("SELECT * FROM shipments WHERE shipment_code = $1::text LIMIT 1");
    expect(route).toContain("sameShipmentRequest");
    expect(route).toContain("return res.status(200).json({ shipment: existing[0], idempotentReplay: true })");
    expect(route).toContain("SHIPMENT_CODE_CONFLICT");
    expect(route).toContain("return res.status(201).json({ shipment: rows[0], idempotentReplay: false })");
    expect(route).toContain("error?.code === \"23505\"");
  });

  it("passes the returned shipment ID into the nomination workflow without guessing the envelope", () => {
    expect(handlerStart).toBeGreaterThanOrEqual(0);
    expect(handler).toContain('post("/projects/"+encodeURIComponent(projectId)+"/shipments",body)');
    expect(handler).toContain("const created=result?.shipment");
    expect(handler).toContain("setShipmentId(created.id)");
    expect(handler).toContain("setShipmentCode(code)");
    expect(handler).toContain("idempotentReplay");
    expect(handler).not.toContain("result.id");
  });
});
