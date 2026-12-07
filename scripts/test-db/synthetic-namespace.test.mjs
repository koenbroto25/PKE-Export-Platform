import test from "node:test";
import assert from "node:assert/strict";
import { validateSyntheticNamespace } from "./synthetic-namespace.mjs";

const validFixture = {
  scenario_code: "SD-176-ALL-MODULES",
  graph: { nodes: [{ id: "SD-176-PKS" }] },
  assumptions: { checksum: "SIMULATED-NOT-A-REAL-HASH", project_id: "SD-PROJECT-001" },
};

test("accepts SD fixture with the exact approved simulated checksum sentinel", () => {
  assert.equal(validateSyntheticNamespace(validFixture), true);
});

test("rejects a real-looking identifier even when other values use SD namespace", () => {
  const fixture = structuredClone(validFixture);
  fixture.assumptions.document_id = "REAL-DOCUMENT-001";
  assert.throws(() => validateSyntheticNamespace(fixture), /non-synthetic identifier/);
});

test("rejects fixtures without SD namespace", () => {
  const fixture = { checksum: "SIMULATED-NOT-A-REAL-HASH", note: "simulation only" };
  assert.throws(() => validateSyntheticNamespace(fixture), /non-synthetic identifier/);
});

test("fails closed if the approved checksum sentinel is missing or duplicated", () => {
  const fixture = { scenario_code: "SD-176", checksum: "SIMULATED-NOT-A-REAL-HASH" };
  assert.equal(validateSyntheticNamespace(fixture), true);
  fixture.extra = { checksum: "SIMULATED-NOT-A-REAL-HASH" };
  assert.throws(() => validateSyntheticNamespace(fixture), /exactly one/);
});
