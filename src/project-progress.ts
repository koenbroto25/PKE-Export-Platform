export type ProjectQuantityProgressInput = {
  targetQuantity: number | string | null | undefined;
  targetUnit: string | null | undefined;
  acceptedQuantity: number | string | null | undefined;
  acceptedUnit: string | null | undefined;
  acceptedEvidenceCount: number | string | null | undefined;
};

export type ProjectQuantityProgress = {
  status: "verified" | "no_accepted_evidence" | "unit_mismatch" | "invalid_target";
  targetQuantity: number | null;
  actualQuantity: number | null;
  unit: string | null;
  acceptedEvidenceCount: number;
  progressPercent: number | null;
  remainingQuantity: number | null;
  overTargetQuantity: number | null;
};

function finitePositive(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function evaluateProjectQuantityProgress(input: ProjectQuantityProgressInput): ProjectQuantityProgress {
  const target = finitePositive(input.targetQuantity);
  const targetUnit = String(input.targetUnit ?? "").trim().toUpperCase();
  const evidenceCount = Math.max(0, Number(input.acceptedEvidenceCount) || 0);
  const acceptedUnit = String(input.acceptedUnit ?? "").trim().toUpperCase();
  const accepted = input.acceptedQuantity === null || input.acceptedQuantity === undefined || input.acceptedQuantity === ""
    ? null
    : Number(input.acceptedQuantity);

  const base = {
    targetQuantity: target,
    unit: targetUnit || null,
    acceptedEvidenceCount: evidenceCount,
    progressPercent: null as number | null,
    remainingQuantity: null as number | null,
    overTargetQuantity: null as number | null,
  };

  if (!target || !targetUnit) return { ...base, status: "invalid_target", actualQuantity: null };
  if (evidenceCount === 0) return { ...base, status: "no_accepted_evidence", actualQuantity: null };
  if (!acceptedUnit || acceptedUnit !== targetUnit || !Number.isFinite(accepted) || (accepted as number) < 0) {
    return { ...base, status: "unit_mismatch", actualQuantity: null };
  }

  const actual = accepted as number;
  const percent = actual / target * 100;
  return {
    ...base,
    status: "verified",
    actualQuantity: actual,
    progressPercent: Math.round(percent * 100) / 100,
    remainingQuantity: Math.max(0, target - actual),
    overTargetQuantity: Math.max(0, actual - target),
  };
}
