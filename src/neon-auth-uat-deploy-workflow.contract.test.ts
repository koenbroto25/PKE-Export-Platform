import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const workflow = readFileSync(
  new URL("../.github/workflows/deploy-neon-auth-webhook-uat.yml", import.meta.url),
  "utf8",
);

describe("isolated Neon Auth UAT deployment workflow", () => {
  it("keeps source changes as the only automatic deployment trigger", () => {
    expect(workflow).toContain('      - "functions/neon-auth-webhook/**"');
    expect(workflow).not.toContain('      - ".github/workflows/deploy-neon-auth-webhook-uat.yml"');
    expect(workflow).toContain("workflow_dispatch:");
  });

  it("uses the current Node action runtime while keeping the application toolchain on Node 22", () => {
    expect(workflow).toContain("uses: actions/setup-node@v7");
    expect(workflow).toContain("node-version: 22");
  });

  it("keeps UAT deployment gated on an available secret and the existing isolated Neon branch", () => {
    expect(workflow).toContain("if: steps.credential.outputs.available == 'true'");
    expect(workflow).toContain("--branch br-silent-shadow-b3oyv0t0");
    expect(workflow).toContain("--runtime nodejs24");
  });
});
