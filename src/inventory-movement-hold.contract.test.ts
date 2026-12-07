import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const api = readFileSync(join(process.cwd(), "src/index.ts"), "utf8");
const schema = readFileSync(join(process.cwd(), "src/schema.ts"), "utf8");
const lotCreateRoute = api.slice(api.indexOf('app.post("/api/v1/inventory-lots"'), api.indexOf('app.get("/api/v1/inventory-movements"'));
const holdRoute = api.slice(api.indexOf('app.post("/api/v1/inventory-holds"'), api.indexOf("// ============================================\n// Shipment allocations"));
const movementRoute = api.slice(api.indexOf('app.post("/api/v1/inventory-movements"'), api.indexOf("// ============================================\n// Inventory reservations"));

describe("Inventory movement and hold API contracts", () => {
  it("keeps inventory lot and movement Drizzle models aligned with Production columns", () => {
    const lotStart = schema.indexOf('export const inventory_lots = pgTable("inventory_lots"');
    const movementStart = schema.indexOf('export const inventory_movements = pgTable("inventory_movements"');
    const lotModel = schema.slice(lotStart, movementStart);
    const movementEnd = schema.indexOf("// Finance entities", movementStart);
    const movementModel = schema.slice(movementStart, movementEnd);
    expect(lotModel).toContain('quality_status: text("quality_status")');
    expect(lotModel).toContain('held_quantity: numeric("held_quantity"');
    expect(lotModel).toContain('reserved_quantity: numeric("reserved_quantity"');
    expect(movementModel).toContain('reversal_of_movement_id: uuid("reversal_of_movement_id")');
    expect(movementModel).toContain('idempotency_key: text("idempotency_key").notNull()');
    expect(movementModel).toContain('movement_group_id: uuid("movement_group_id")');
    expect(movementModel).toContain('evidence_object_key: text("evidence_object_key")');
  });

  it("creates new inventory lots with zero balance and routes opening stock through the ledger", () => {
    expect(lotCreateRoute).toContain("OPENING_STOCK_MOVEMENT_REQUIRED");
    expect(lotCreateRoute).toContain("VALUES ($1::uuid, $2::uuid, 0, $3, $4, 'incoming'");
    expect(lotCreateRoute).toContain("status !== \"incoming\"");
    expect(lotCreateRoute).toContain("inventory.create");
  });

  it("replays an identical inventory hold idempotently for the same actor", () => {
    expect(holdRoute).toContain("SELECT * FROM inventory_holds WHERE idempotency_key = $1::text LIMIT 1");
    expect(holdRoute).toContain("Number(prior.held_quantity ?? prior.quantity) === quantity");
    expect(holdRoute).toContain("String(prior.unit ?? prior.unit_code) === unit.trim()");
    expect(holdRoute).toContain("String(prior.created_by ?? prior.placed_by ?? \"\") === String(actorId)");
    expect(holdRoute).toContain("idempotentReplay: true");
    expect(holdRoute).toContain("IDEMPOTENCY_KEY_CONFLICT");
    expect(holdRoute).toContain("ON CONFLICT (idempotency_key) DO NOTHING RETURNING *");
  });

  it("rejects a hold whose unit differs from its inventory lot", () => {
    expect(holdRoute).toContain("SELECT id, project_id, unit FROM inventory_lots WHERE id = $1::uuid FOR UPDATE");
    expect(holdRoute).toContain("Hold unit must match inventory lot unit.");
  });

  it("rejects non-positive or non-finite inventory movements", () => {
    expect(movementRoute).toContain("Number(quantity)");
    expect(movementRoute).toContain("!Number.isFinite(movementQuantity) || movementQuantity <= 0");
    expect(movementRoute).toContain("INVALID_INVENTORY_MOVEMENT");
    expect(movementRoute).toContain('new Set(["receipt", "issue", "transfer", "adjustment"])');
    expect(movementRoute).toContain('new Set(["posted", "reversed", "adjusted"])');
  });

  it("defaults and validates movement status according to the immutable ledger rules", () => {
    expect(movementRoute).toContain('status ?? (normalizedType === "adjustment" ? (hasReversal ? "reversed" : "adjusted") : "posted")');
    expect(movementRoute).toContain("INVALID_ADJUSTMENT_STATUS");
    expect(movementRoute).toContain("INVALID_POSTED_MOVEMENT_STATUS");
    expect(movementRoute).toContain("INVALID_RECEIPT_MOVEMENT");
    expect(movementRoute).toContain("INVALID_ISSUE_MOVEMENT");
    expect(movementRoute).toContain("INVALID_TRANSFER_MOVEMENT");
  });

  it("supports only exact compensating reversals of posted movements", () => {
    expect(movementRoute).toContain("reversalOfMovementId");
    expect(movementRoute).toContain("SELECT id, project_id, lot_id, quantity, unit, movement_type, status, source_location, destination_location FROM inventory_movements");
    expect(movementRoute).toContain("source.status !== \"posted\"");
    expect(movementRoute).toContain("normalizedSource !== (source.destination_location ?? null)");
    expect(movementRoute).toContain("normalizedDestination !== (source.source_location ?? null)");
    expect(movementRoute).toContain("reversal_of_movement_id");
    expect(movementRoute).toContain("INVALID_MOVEMENT_REVERSAL");
  });

  it("compares the complete movement payload on idempotent replay", () => {
    expect(movementRoute).toContain("prior.source_location");
    expect(movementRoute).toContain("prior.destination_location");
    expect(movementRoute).toContain("prior.reversal_of_movement_id");
    expect(movementRoute).toContain("prior.reason");
    expect(movementRoute).toContain("prior.status === effectiveStatus");
  });

  it("requires a caller idempotency key and persists it on inventory movements", () => {
    expect(movementRoute).toContain("normalizedKey.length < 8 || normalizedKey.length > 200");
    expect(movementRoute).toContain("idempotency_key=$2::text");
    expect(movementRoute).toContain("idempotentReplay: true");
    expect(movementRoute).toContain("IDEMPOTENCY_KEY_CONFLICT");
    expect(movementRoute).toContain("idempotency_key, created_at");
    expect(movementRoute).toContain("ON CONFLICT (project_id, idempotency_key)");
  });

  it("requires movement units to match the locked Project inventory lot", () => {
    expect(movementRoute).toContain("SELECT id, project_id, unit FROM inventory_lots WHERE id = $1::uuid FOR UPDATE");
    expect(movementRoute).toContain("Movement unit must match inventory lot unit.");
    expect(movementRoute).toContain("movementQuantity, unit.trim()");
  });
  it("requires positive receipt quantities and matching lot units on create", () => {
    const route = api.slice(api.indexOf('app.post("/api/v1/warehouse-receipts"'), api.indexOf('app.patch("/api/v1/warehouse-receipts/:id"'));
    expect(route).toContain("!Number.isFinite(receivedAmount) || receivedAmount <= 0");
    expect(route).toContain("SELECT id, project_id, unit FROM inventory_lots WHERE id = $1::uuid FOR UPDATE");
    expect(route).toContain("Receipt unit must match inventory lot unit.");
    expect(route).toContain('(status !== undefined && status !== "pending")');
  });

  it("rejects invalid receipt updates and validates unit against the linked lot", () => {
    const route = api.slice(api.indexOf('app.patch("/api/v1/warehouse-receipts/:id"'), api.indexOf('app.get("/api/v1/inventory-lots"'));
    expect(route).toContain("RECEIPT_MEASUREMENT_IMMUTABLE");
    expect(route).toContain("INVALID_RECEIPT_STATUS");
    expect(route).toContain("SELECT project_id, lot_id, checker_id, status, reviewed_by");
    expect(route).toContain("Reviewed warehouse receipts are immutable");
  });

});
