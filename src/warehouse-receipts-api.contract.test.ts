import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const api = readFileSync(join(process.cwd(), "src/index.ts"), "utf8");
const schema = readFileSync(join(process.cwd(), "src/schema.ts"), "utf8");
const app = readFileSync(join(process.cwd(), "frontend/src/App.tsx"), "utf8");
const createStart = api.indexOf('app.post("/api/v1/warehouse-receipts"');
const reviewStart = api.indexOf('app.patch("/api/v1/warehouse-receipts/:id"');
const nextRoute = api.indexOf('app.get("/api/v1/inventory-lots"', reviewStart);
const createRoute = api.slice(createStart, reviewStart);
const reviewRoute = api.slice(reviewStart, nextRoute);

describe("PKE warehouse receipt API follows Production evidence guards", () => {
  it("creates receipts only in pending state and stores optional GPS as a complete tuple", () => {
    expect(createStart).toBeGreaterThanOrEqual(0);
    expect(createRoute).toContain('(status !== undefined && status !== "pending")');
    expect(createRoute).toContain("'pending'");
    expect(createRoute).toContain("gps_latitude, gps_longitude, gps_accuracy");
    expect(createRoute).toContain("gpsProvided ? Number(gpsLatitude) : null");
    expect(createRoute).toContain("INVALID_WAREHOUSE_RECEIPT");
  });

  it("requires the prepared idempotency schema, replays exact receipts and rejects key reuse", () => {
    expect(createRoute).toContain("normalizedKey.length < 8 || normalizedKey.length > 200");
    expect(createRoute).toContain("WAREHOUSE_RECEIPT_IDEMPOTENCY_SCHEMA_REQUIRED");
    expect(createRoute).toContain("column_ready");
    expect(createRoute).toContain("index_ready");
    expect(createRoute).toContain("constraint_ready");
    expect(createRoute).toContain("trigger_ready");
    expect(createRoute).toContain("policy_ready");
    expect(createRoute).toContain("receiptIdempotencyReady");
    expect(createRoute).toContain("SELECT * FROM warehouse_receipts WHERE project_id=$1::uuid AND idempotency_key=$2::text");
    expect(createRoute).toContain("ON CONFLICT (project_id, idempotency_key) WHERE idempotency_key IS NOT NULL DO NOTHING RETURNING *");
    expect(createRoute).toContain("IDEMPOTENCY_KEY_CONFLICT");
    expect(createRoute).toContain("sameNullableNumber(prior.gps_latitude, normalizedGps.latitude)");
    expect(createRoute).toContain("idempotentReplay: true");
  });

  it("validates Project, trip, lot, measured quantity, GPS and capture timestamp", () => {
    expect(createRoute).toContain("!p16UuidPattern.test(projectId)");
    expect(createRoute).toContain("!p16UuidPattern.test(truckTripId)");
    expect(createRoute).toContain("!p16UuidPattern.test(lotId)");
    expect(createRoute).toContain("receivedAmount <= 0");
    expect(createRoute).toContain("FUTURE_CHECK_TIMESTAMP");
    expect(createRoute).toContain("gpsValid");
  });

  it("keeps the Drizzle receipt model aligned with Production review and idempotency fields", () => {
    const modelStart = schema.indexOf('export const warehouse_receipts = pgTable("warehouse_receipts"');
    const modelEnd = schema.indexOf('export const inventory_lots = pgTable("inventory_lots"', modelStart);
    const model = schema.slice(modelStart, modelEnd);
    expect(model).toContain('reviewed_by: uuid("reviewed_by")');
    expect(model).toContain('reviewed_at: timestamp("reviewed_at", { withTimezone: true })');
    expect(model).toContain('idempotency_key: text("idempotency_key")');
  });

  it("keeps measured quantity and unit immutable after capture", () => {
    expect(reviewRoute).toContain("RECEIPT_MEASUREMENT_IMMUTABLE");
    expect(reviewRoute).not.toContain("received_quantity = COALESCE");
    expect(reviewRoute).not.toContain("unit = COALESCE");
  });

  it("requires a different authorized reviewer and database-managed review metadata", () => {
    expect(reviewRoute).toContain('requireProjectPermission(req, res, receipt.project_id, "warehouse.update")');
    expect(reviewRoute).toContain("String(receipt.checker_id) === String(actorId)");
    expect(reviewRoute).toContain("reviewed_by=CASE WHEN $2::text IS NOT NULL THEN $9::uuid ELSE reviewed_by END");
    expect(reviewRoute).toContain("reviewed_at=CASE WHEN $2::text IS NOT NULL THEN now() ELSE reviewed_at END");
  });

  it("requires weighbridge, lot and GPS evidence for verification and reasons for exceptions", () => {
    expect(reviewRoute).toContain("RECEIPT_VERIFICATION_EVIDENCE_REQUIRED");
    expect(reviewRoute).toContain("RECEIPT_VARIANCE_REASON_REQUIRED");
    expect(reviewRoute).toContain("RECEIPT_REJECTION_REASON_REQUIRED");
    expect(reviewRoute).toContain("RECEIPT_ALREADY_REVIEWED");
  });

  it("does not expose payment execution or permit edits to immutable receipt measurements", () => {
    expect(reviewRoute).toContain("inventory adjustment");
    expect(createRoute).toContain("warehouse.receipt.create");
    expect(reviewRoute).toContain("warehouse.update");
  });
  it("renders Project-scoped Warehouse receipt and inventory evidence instead of permanent placeholder metrics", () => {
    const start = app.indexOf("function WarehouseWorkspacePage(");
    const end = app.indexOf("\\nfunction FunderWorkspacePage(", start);
    const page = app.slice(start, end);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(page).toContain("get(`/warehouse-receipts?projectId=${encodeURIComponent(projectId)}`)");
    expect(page).toContain("get(`/inventory-lots?projectId=${encodeURIComponent(projectId)}`)");
    expect(page).toContain("get(`/inventory-movements?projectId=${encodeURIComponent(projectId)}`)");
    expect(page).toContain("Belum tersedia pada simulasi");
    expect(page).toContain("receiptRows.map");
    expect(page).toContain("lotRows.map");
    expect(page).toContain("movementRows.map");
    expect(page).not.toContain('value="—" foot="Tidak ada data dummy"');
  });

});
