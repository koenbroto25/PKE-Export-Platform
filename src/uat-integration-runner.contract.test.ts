import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { main, validateUatTarget } from "../scripts/test-db/uat-readonly-runner.mjs";

describe("retired multi-branch Neon UAT runner", () => {
  it("fails closed and never accepts an alternate Neon branch", () => {
    const result = validateUatTarget({
      PKE_UAT_DATABASE_URL: "postgresql://must-not-be-used",
      PKE_UAT_BRANCH_ID: "br-ancient-sun-b34xn9ko",
    });
    expect(result.ok).toBe(false);
    expect(result.problems.join(" ")).toContain("retired");
  });
  it("requires explicit owner confirmation before provisioning the isolated acceptance database", () => {
    const workflow = readFileSync(new URL("../.github/workflows/pke-acceptance-database.yml", import.meta.url), "utf8");
    expect(workflow).toContain("workflow_dispatch:");
    expect(workflow).toContain("if: inputs.confirm_acceptance_database == true");
    expect(workflow).toContain("default: false");
    expect(workflow.split(/\\r?\\n/).filter((line) => /^\\s+push:/.test(line))).toHaveLength(0);
  });
  it("returns a non-zero result without opening a database connection", async () => {
    expect(await main()).toBe(1);
  });
});
