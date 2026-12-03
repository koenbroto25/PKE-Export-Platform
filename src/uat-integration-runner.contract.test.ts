import { describe, expect, it } from "vitest";
import { validateUatTarget, UAT_TARGET } from "../scripts/test-db/uat-readonly-runner.mjs";

const valid = () => ({
  PKE_UAT_PROJECT_ID: UAT_TARGET.projectId,
  PKE_UAT_BRANCH_ID: UAT_TARGET.branchId,
  PKE_UAT_BRANCH_NAME: UAT_TARGET.branchName,
  PKE_UAT_DATABASE_URL: `postgresql://app_runtime_secure:dummy@ep-flat-cell-b38z0q95.c-4.ap-southeast-1.aws.neon.tech:5432/neondb?sslmode=require`,
});

describe("isolated UAT runner target guard", () => {
  it("accepts only the explicit UAT project, branch, endpoint, database and runtime role", () => {
    expect(validateUatTarget(valid()).ok).toBe(true);
  });
  it("rejects Production endpoint", () => {
    const env = valid();
    env.PKE_UAT_DATABASE_URL = "postgresql://app_runtime_secure:dummy@ep-odd-resonance-b3zb42fw.c-4.ap-southeast-1.aws.neon.tech/neondb?sslmode=require";
    expect(validateUatTarget(env).ok).toBe(false);
  });
  it("rejects DATABASE_URL fallback even when UAT URL is valid", () => {
    expect(validateUatTarget({ ...valid(), DATABASE_URL: "postgresql://production" }).ok).toBe(false);
  });
  it("rejects wrong branch identity and wrong runtime role", () => {
    expect(validateUatTarget({ ...valid(), PKE_UAT_BRANCH_ID: "br-damp-shape-b3xlh4nr" }).ok).toBe(false);
    expect(validateUatTarget({ ...valid(), PKE_UAT_BRANCH_NAME: "p18-validation-111-corrected-20261123" }).ok).toBe(false);
    const env = valid();
    env.PKE_UAT_DATABASE_URL = env.PKE_UAT_DATABASE_URL.replace("app_runtime_secure", "postgres");
    expect(validateUatTarget(env).ok).toBe(false);
  });
});
