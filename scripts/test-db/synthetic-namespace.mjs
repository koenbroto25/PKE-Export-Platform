/**
 * Validate the isolated acceptance fixture namespace.
 * The one approved checksum sentinel is deliberately textual and contains
 * "REAL-HASH"; it is a simulated placeholder, not a real document checksum.
 */
export function validateSyntheticNamespace(payload) {
  const serialized = JSON.stringify(payload);
  const sentinel = '"checksum":"SIMULATED-NOT-A-REAL-HASH"';
  const sentinelCount = serialized.split(sentinel).length - 1;
  if (sentinelCount !== 1) {
    throw new Error("Expected exactly one approved simulated checksum sentinel.");
  }
  const normalized = serialized.replace(sentinel, '"checksum":"APPROVED-SYNTHETIC-CHECKSUM"');
  if (!normalized.includes("SD-") || normalized.includes("REAL-")) {
    throw new Error("Acceptance fixture contains a non-synthetic identifier or lacks SD- namespace.");
  }
  return true;
}
