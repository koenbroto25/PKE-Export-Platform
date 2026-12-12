import { chromium } from "playwright";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function main() {
  const baseUrl = process.env.PKE_UAT_PREVIEW_URL || "https://pke-export-platform-git-main-apphubsite.vercel.app";
  const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  const runId = process.env.GITHUB_RUN_ID || "local-uat-smoke";
  const branch = process.env.GITHUB_REF_NAME || "main";
  const eventName = process.env.GITHUB_EVENT_NAME || "workflow_dispatch";

  assert(branch === "main", "Hosted Auth UAT may run only from main.");
  assert(eventName !== "pull_request", "Hosted Auth UAT must not run for pull requests.");
  assert(typeof bypass === "string" && bypass.length > 8, "VERCEL_AUTOMATION_BYPASS_SECRET is required.");

  const origin = new URL(baseUrl).origin;
  assert(origin === "https://pke-export-platform-git-main-apphubsite.vercel.app", "Unexpected Preview origin; refusing to test another deployment.");

  const unprovisionedEmail = `pke-auth-negative-${runId}@example.test`;
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext();
    // Scope the bypass header to this exact Preview origin. Never send it to Neon Auth.
    await context.route(origin + "/**", async (route) => {
      const headers = { ...route.request().headers(), "x-vercel-protection-bypass": bypass };
      await route.continue({ headers });
    });

    const page = await context.newPage();
    let neonSignupRequests = 0;
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.pathname.replace(/\/+$/, "").endsWith("/sign-up/email")) neonSignupRequests += 1;
    });

    let pageResponse;
    try {
      pageResponse = await page.goto(baseUrl + "/bootstrap-admin", { waitUntil: "domcontentloaded", timeout: 30000 });
    } catch (error) {
      throw new Error("Preview page could not be opened: " + (error instanceof Error ? error.message : "navigation failed"));
    }
    assert(pageResponse && pageResponse.ok(), "Preview returned HTTP " + (pageResponse ? pageResponse.status() : "no response") + ".");
    await page.getByRole("heading", { name: "Aktivasi Admin UAT" }).waitFor({ state: "visible", timeout: 15000 });
    const manifestLinkCount = await page.locator('link[rel="manifest"]').count();
    assert(manifestLinkCount === 0, "Protected UAT Preview must not request the manifest through Vercel SSO.");

    const provisionedAdminEmail = page.getByLabel("Email Admin UAT yang diprovisikan");
    await provisionedAdminEmail.waitFor({ state: "visible", timeout: 10000 });
    try {
      // The React page loads the pending mailbox asynchronously after first paint.
      // Visibility alone does not mean the database lookup has completed.
      await page.waitForFunction(() => {
        const input = Array.from(document.querySelectorAll("input")).find(
          (element) => element instanceof HTMLInputElement
            && element.type === "email"
            && element.readOnly,
        );
        return input instanceof HTMLInputElement
          && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.value);
      }, undefined, { timeout: 15000 });
    } catch {
      const diagnostics = await provisionedAdminEmail.evaluate((element) => ({
        isReadOnly: element instanceof HTMLInputElement && element.readOnly,
        hasValidValue: element instanceof HTMLInputElement
          && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(element.value),
        valueLength: element instanceof HTMLInputElement ? element.value.length : -1,
        ariaBusy: element.getAttribute("aria-busy"),
        placeholder: element.getAttribute("placeholder"),
      }));
      const lookup = await page.evaluate(async () => {
        try {
          const response = await fetch("/api/v1/auth/bootstrap-first-admin/pending-email", {
            method: "GET",
            headers: { Accept: "application/json" },
            cache: "no-store",
          });
          const body = await response.json().catch(() => ({}));
          return {
            status: response.status,
            code: typeof body?.code === "string" ? body.code : null,
            hasEmail: typeof body?.email === "string",
            error: typeof body?.error === "string" ? body.error : null,
          };
        } catch (error) {
          return { status: 0, code: null, hasEmail: false, error: error instanceof Error ? error.message : "fetch failed" };
        }
      });
      const visibleError = await page.locator('[role="alert"]').allTextContents();
      throw new Error("Pending Admin mailbox did not load into the read-only UI input: "
        + JSON.stringify({ ...diagnostics, lookup, visibleError }));
    }
    const displayedAdminEmail = await provisionedAdminEmail.inputValue();
    const isReadOnly = await provisionedAdminEmail.evaluate((element) => element instanceof HTMLInputElement && element.readOnly);
    assert(
      isReadOnly && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(displayedAdminEmail),
      "The pending Admin mailbox must be valid and read-only before hosted acceptance.",
    );

    const pendingAdminConfig = await page.evaluate(async () => {
      const response = await fetch("/api/v1/auth/bootstrap-first-admin/pending-email", {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      const body = await response.json().catch(() => ({}));
      return { status: response.status, email: body?.email };
    });
    assert(
      pendingAdminConfig.status === 200
        && typeof pendingAdminConfig.email === "string"
        && pendingAdminConfig.email.toLowerCase() === displayedAdminEmail.toLowerCase(),
      "Bootstrap UI email does not match the current pending Admin identity returned by isolated UAT.",
    );

    // The provisioned address must pass the positive PKE gate, but this smoke test
    // deliberately does not create an Auth account or send an OTP; it tests the negative preflight only.
    const provisionedPreflight = await page.evaluate(async (email) => {
      const response = await fetch("/api/v1/auth/bootstrap-first-admin/check-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = await response.json().catch(() => ({}));
      return { status: response.status, body };
    }, displayedAdminEmail);
    assert(
      provisionedPreflight.status === 200 && provisionedPreflight.body?.eligible === true,
      "The provisioned Admin email did not pass the positive PKE preflight (HTTP " + provisionedPreflight.status + ").",
    );

    // With email verification enabled, Better Auth may return HTTP 200 for a denied signup
    // to prevent account enumeration. Verify the explicit PKE preflight denial instead.
    const preflight = await page.evaluate(async (email) => {
      const response = await fetch("/api/v1/auth/bootstrap-first-admin/check-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = await response.json().catch(() => ({}));
      return { status: response.status, body };
    }, unprovisionedEmail);

    assert(
      preflight.status === 403 && preflight.body?.eligible === false && preflight.body?.code === "PKE_ADMIN_PROVISION_REQUIRED",
      "UAT preflight did not explicitly reject the unprovisioned synthetic email (HTTP " + preflight.status + "). Refusing to continue.",
    );
    assert(neonSignupRequests === 0, "The negative preflight test unexpectedly called Neon Auth sign-up; no signup or OTP should be triggered by this test.");

    console.log(JSON.stringify({
      result: "PASS",
      check: "isolated Preview rejects unprovisioned email before Neon Auth sign-up",
      runId,
      syntheticEmail: unprovisionedEmail,
      previewOrigin: origin,
      provisionedEmailEligible: provisionedPreflight.body.eligible === true,
      manifestLinkCount,
      preflightHttpStatus: preflight.status,
      preflightCode: preflight.body.code,
      provisionedAdminEmailReadOnly: true,
      neonSignupRequests,
      ssoProtection: "enabled; CI-only bypass header scoped to Preview origin",
    }));
    await context.close();
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error("PERSISTENT_AUTH_UAT_PREVIEW_BLOCKED:", error instanceof Error ? error.message : "Unknown error");
  process.exitCode = 1;
});
