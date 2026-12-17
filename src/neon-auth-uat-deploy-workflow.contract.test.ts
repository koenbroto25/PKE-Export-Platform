import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const workflow = readFileSync(
  new URL("../.github/workflows/deploy-neon-auth-webhook-uat.yml", import.meta.url),
  "utf8",
);

const bootstrapUi = readFileSync(
  new URL("../frontend/src/App.tsx", import.meta.url),
  "utf8",
);
const bootstrapApi = readFileSync(
  new URL("./index.ts", import.meta.url),
  "utf8",
);
const bootstrapRecoveryMigration = readFileSync(
  new URL("../migrations/148_uat_first_admin_auth_resume_state.sql", import.meta.url),
  "utf8",
);

describe("isolated Neon Auth UAT bootstrap recovery after account creation", () => {
  it("returns only the sole still-pending Admin with safely matched Auth account state", () => {
    expect(bootstrapRecoveryMigration).toContain("public.pke_get_pending_first_admin_auth_state()");
    expect(bootstrapRecoveryMigration).toContain('LEFT JOIN neon_auth."user" AS au');
    expect(bootstrapRecoveryMigration).toContain('(u.neon_auth_user_id IS NULL OR u.neon_auth_user_id = au.id)');
    expect(bootstrapRecoveryMigration).toContain('COALESCE(au."emailVerified", false)');
    expect(bootstrapRecoveryMigration).toContain("GRANT EXECUTE ON FUNCTION public.pke_get_pending_first_admin_auth_state() TO app_runtime_secure");
    expect(bootstrapRecoveryMigration).toContain("FROM PUBLIC");
  });

  it("serves recovery state from the UAT-only API without exposing credentials", () => {
    expect(bootstrapApi).toContain("SELECT * FROM public.pke_get_pending_first_admin_auth_state()");
    expect(bootstrapApi).toContain("authAccountExists: rows[0].auth_account_exists");
    expect(bootstrapApi).toContain("emailVerified: rows[0].email_verified");
  });

  it("resumes OTP verification and existing-password login instead of attempting duplicate sign-up", () => {
    expect(bootstrapUi).toContain("const hasAuthAccount = payload?.authAccountExists === true");
    expect(bootstrapUi).toContain("setOtpSent(hasAuthAccount)");
    expect(bootstrapUi).toContain("authAccountExists ? 'current-password' : 'new-password'");
    expect(bootstrapUi).toContain("authClient.emailOtp.sendVerificationOtp({ email })");
    expect(bootstrapUi).toContain("if (!otpSent) {");
  });
});

describe("isolated Neon Auth UAT bootstrap email loading", () => {
  it("accepts the provisioned email returned by the pending Admin endpoint", () => {
    const validation = bootstrapUi.match(/if \(!\/(.+?)\/\.test\(pendingEmail\)\)/);
    expect(validation).not.toBeNull();

    const emailPattern = new RegExp(validation?.[1] ?? "");
    expect(emailPattern.test("uat-admin@example.org")).toBe(true);
    expect(emailPattern.test("not-an-email")).toBe(false);
    expect(emailPattern.test("uat admin@example.org")).toBe(false);
  });
});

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
