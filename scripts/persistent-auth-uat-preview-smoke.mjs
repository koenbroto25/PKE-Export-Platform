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

  const email = "pke-auth-negative-" + runId + "@example.test";
  const password = "UatOnly-" + runId + "-Pass9!";
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext();
    // Scope the SSO bypass header to the exact Vercel Preview origin. Never send it
    // to Neon Auth or any third-party origin.
    await context.route(origin + "/**", async (route) => {
      const headers = {
        ...route.request().headers(),
        "x-vercel-protection-bypass": bypass,
      };
      await route.continue({ headers });
    });

    const page = await context.newPage();
    let pageResponse;
    try {
      pageResponse = await page.goto(baseUrl + "/bootstrap-admin", { waitUntil: "domcontentloaded", timeout: 30000 });
    } catch (error) {
      throw new Error("Preview page could not be opened: " + (error instanceof Error ? error.message : "navigation failed"));
    }
    assert(pageResponse && pageResponse.ok(), "Preview returned HTTP " + (pageResponse ? pageResponse.status() : "no response") + ".");
    await page.getByRole("heading", { name: "Aktivasi Admin pertama" }).waitFor({ state: "visible", timeout: 15000 });

    let signupResponse = null;
    let signupBody = "";
    const signupResponsePromise = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname.replace(/\/+$/, "").endsWith("/sign-up/email");
    }, { timeout: 25000 }).then(async (response) => {
      signupResponse = response;
      signupBody = await response.text().catch(() => "");
      return response;
    });

    await page.getByLabel("Email yang diprovisikan Admin").fill(email);
    await page.getByLabel("Nama").fill("Blocked synthetic UAT " + runId);
    await page.getByLabel("Password awal").fill(password);
    await page.getByRole("button", { name: "Kirim kode verifikasi" }).click();

    await signupResponsePromise;
    assert(signupResponse !== null, "Neon Auth sign-up request was not observed.");
    assert(signupResponse.status() >= 400, "Unprovisioned synthetic email was unexpectedly accepted (HTTP " + signupResponse.status() + ").");
    assert(
      /PKE_ADMIN_PROVISION_REQUIRED|Akun harus diprovisikan terlebih dahulu|provision.*required|not.*allowed/i.test(signupBody),
      "Expected the PKE pre-provisioning rejection; received an unexpected Neon Auth error (HTTP " + signupResponse.status() + ").",
    );

    console.log(JSON.stringify({
      result: "PASS",
      check: "real Neon Auth SDK sign-up rejected by signed user.before_create webhook",
      runId,
      syntheticEmail: email,
      authHttpStatus: signupResponse.status(),
      providerWebhook: "blocking user.before_create",
      previewOrigin: origin,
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
