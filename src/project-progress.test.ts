import { describe, expect, it } from "vitest";
import { evaluateProjectQuantityProgress } from "./project-progress";

describe("verified Project quantity progress", () => {
  const base = { targetQuantity: 1000, targetUnit: "MT", acceptedQuantity: 250, acceptedUnit: "MT", acceptedEvidenceCount: 1 };

  it("calculates progress only from independently accepted quantity reconciliation", () => {
    expect(evaluateProjectQuantityProgress(base)).toMatchObject({
      status: "verified", targetQuantity: 1000, actualQuantity: 250, unit: "MT",
      acceptedEvidenceCount: 1, progressPercent: 25, remainingQuantity: 750, overTargetQuantity: 0,
    });
  });

  it("does not convert missing accepted evidence into zero actual progress", () => {
    expect(evaluateProjectQuantityProgress({ ...base, acceptedQuantity: null, acceptedUnit: null, acceptedEvidenceCount: 0 })).toMatchObject({
      status: "no_accepted_evidence", actualQuantity: null, progressPercent: null, remainingQuantity: null,
    });
  });

  it("fails closed when evidence units differ from the Project target unit", () => {
    expect(evaluateProjectQuantityProgress({ ...base, acceptedUnit: "KG" })).toMatchObject({
      status: "unit_mismatch", actualQuantity: null, progressPercent: null,
    });
  });

  it("keeps over-target quantity visible instead of clipping the actual figure", () => {
    expect(evaluateProjectQuantityProgress({ ...base, acceptedQuantity: 1250 })).toMatchObject({
      status: "verified", actualQuantity: 1250, progressPercent: 125, remainingQuantity: 0, overTargetQuantity: 250,
    });
  });

  it("rejects missing, zero, negative, or non-finite target quantities", () => {
    for (const targetQuantity of [null, 0, -1, "not-a-number"]) {
      expect(evaluateProjectQuantityProgress({ ...base, targetQuantity })).toMatchObject({
        status: "invalid_target", actualQuantity: null, progressPercent: null,
      });
    }
  });
});
