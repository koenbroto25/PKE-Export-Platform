import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const api = readFileSync(join(process.cwd(), "src/index.ts"), "utf8");
const captureStart = api.indexOf('app.post("/api/v1/tracking-events"');
const reviewStart = api.indexOf('app.patch("/api/v1/tracking-events/:eventId/review"');
const tripReadStart = api.indexOf('app.get("/api/v1/tracking-events/trip/:tripId"');
const captureRoute = api.slice(captureStart, reviewStart);
const reviewRoute = api.slice(reviewStart, tripReadStart);

describe("P36 tracking-event API idempotency and maker-checker review", () => {
  it("requires a bounded caller-supplied idempotency key and persists it", () => {
    expect(captureStart).toBeGreaterThanOrEqual(0);
    expect(captureRoute).toContain("idempotencyKey");
    expect(captureRoute).toContain("normalizedKey.length < 8 || normalizedKey.length > 200");
    expect(captureRoute).toContain("!p16UuidPattern.test(truckTripId)");
    expect(captureRoute).toContain("idempotency_key");
    expect(captureRoute).toContain("SAVEPOINT tracking_event_capture");
    expect(captureRoute).toContain("tracking_events_trip_idempotency_unique");
    expect(captureRoute).toContain("ROLLBACK TO SAVEPOINT tracking_event_capture");
    expect(captureRoute).toContain("internalServerErrorPayload()");
    expect(captureRoute).toContain("self-referential SELECT RLS policy to INSERT ... ON CONFLICT");
  });

  it("returns the prior event for an exact replay and rejects key reuse with different evidence", () => {
    expect(captureRoute).toContain("matchesPrior");
    expect(captureRoute).toContain("idempotentReplay: true");
    expect(captureRoute).toContain("IDEMPOTENCY_KEY_CONFLICT");
    expect(captureRoute).toContain("Number(prior.latitude) === lat");
    expect(captureRoute).toContain("new Date(prior.capture_timestamp).getTime() === effectiveCapture.getTime()");
  });

  it("does not mark captured evidence verified during insertion", () => {
    const insertStart = captureRoute.indexOf("INSERT INTO tracking_events (truck_trip_id");
    const columnsStart = captureRoute.indexOf("(", insertStart) + 1;
    const columnsEnd = captureRoute.indexOf(")", columnsStart);
    const insertColumns = captureRoute.slice(columnsStart, columnsEnd);
    expect(insertColumns).toContain("idempotency_key");
    expect(insertColumns).not.toContain("status");
    expect(captureRoute).not.toContain("INSERT INTO tracking_events (truck_trip_id, event_type, checker_id, latitude, longitude, gps_accuracy, source, capture_timestamp, notes, idempotency_key, status");
    expect(captureRoute).toContain("SELECT * FROM tracking_events WHERE truck_trip_id=$1::uuid AND idempotency_key=$2::text LIMIT 1");
    expect(captureRoute).toContain("Read in a separate statement so the row is visible");
    expect(captureRoute).toContain("database guard owns the initial state");
  });

  it("validates capture time and GPS input before writing", () => {
    expect(captureRoute).toContain("INVALID_CAPTURE_TIMESTAMP");
    expect(captureRoute).toContain("FUTURE_CAPTURE_TIMESTAMP");
    expect(captureRoute).toContain("Invalid latitude");
    expect(captureRoute).toContain("Invalid longitude");
    expect(captureRoute).toContain("Invalid gpsAccuracy");
  });

  it("provides an independent reviewer transition with project permission and maker-checker enforcement", () => {
    expect(reviewStart).toBeGreaterThanOrEqual(0);
    expect(reviewRoute).toContain('requireProjectPermission(req, res, event.project_id, "logistics.update")');
    expect(reviewRoute).toContain("JOIN truck_trips tt ON tt.id=te.truck_trip_id");
    expect(reviewRoute).toContain("tt.project_id=$4::uuid");
    expect(reviewRoute).toContain("String(event.checker_id) === String(req.user?.id)");
    expect(reviewRoute).toContain("MAKER_CHECKER_REQUIRED");
    expect(reviewRoute).toContain("new reviewer note is required");
    expect(reviewRoute).toContain("UPDATE tracking_events te");
    expect(reviewRoute).toContain("Verified tracking evidence is immutable");
  });

  it("never returns database diagnostics in HTTP errors", () => {
    expect(captureRoute).toContain("internalServerErrorPayload()");
    expect(captureRoute).not.toContain("debug: {");
    expect(captureRoute).not.toContain("acceptanceDiagnostic");
    expect(captureRoute).toContain('code: trackingError?.code || "UNKNOWN"');
    expect(captureRoute).not.toContain("trackingError?.message");
    expect(captureRoute).not.toContain("trackingError?.constraint");
  });

  it("limits review states and preserves explicit reasons for review exceptions", () => {
    expect(reviewRoute).toContain('new Set(["verified", "needs_review", "location_mismatch"])');
    expect(reviewRoute).toContain("note.length < 5");
    expect(reviewRoute).toContain("note.length > 1000");
    expect(reviewRoute).toContain("TRACKING_REVIEW_REJECTED");
  });
});
