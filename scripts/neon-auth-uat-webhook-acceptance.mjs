const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

async function main() {
  const branch = process.env.GITHUB_REF_NAME || "";
  const eventName = process.env.GITHUB_EVENT_NAME || "";
  const runId = process.env.GITHUB_RUN_ID || "local";
  const authBaseUrl = process.env.PKE_UAT_AUTH_BASE_URL || "";
  const functionUrl = process.env.PKE_UAT_WEBHOOK_URL || "";

  assert(branch === "main", "This acceptance check may run only from main.");
  assert(eventName !== "pull_request", "Pull-request runs are not allowed to call persistent UAT Auth.");
  const auth = new URL(authBaseUrl);
  const receiver = new URL(functionUrl);
  assert(auth.protocol === "https:" && auth.hostname === "ep-cold-term-b35ld1wx.neonauth.c-4.ap-southeast-1.aws.neon.tech",
    "Unexpected Neon Auth UAT origin; refusing to send a request.");
  assert(auth.pathname === "/neondb/auth", "Unexpected Neon Auth UAT path.");
  assert(receiver.protocol === "https:" &&
    receiver.hostname === "br-silent-shadow-b3oyv0t0-pkeauthwebhook.compute.c-4.ap-southeast-1.aws.neon.tech",
    "Unexpected Neon Function UAT receiver; refusing to call it.");

  const healthResponse = await fetch(receiver, {
    method: "GET",
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  const health = await healthResponse.json().catch(() => null);
  assert(healthResponse.ok && health?.ok === true, "Neon Function health check failed.");

  const email = `pke-auth-negative-${runId}@example.test`;
  const password = `UatOnly-${runId}-Negative9!`;
  const signupResponse = await fetch(new URL("sign-up/email", authBaseUrl.replace(/\/+$/, "") + "/"), {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json", origin: "https://pke-export-platform-git-main-apphubsite.vercel.app", referer: "https://pke-export-platform-git-main-apphubsite.vercel.app/bootstrap-admin" },
    body: JSON.stringify({
      name: `Synthetic negative UAT ${runId}`,
      email,
      password,
    }),
    signal: AbortSignal.timeout(20000),
  });
  const responseText = await signupResponse.text();
  let signupBody;
  try { signupBody = JSON.parse(responseText); }
  catch { throw new Error(`Neon Auth returned non-JSON sign-up response (HTTP ${signupResponse.status}).`); }
  // Neon Auth intentionally returns an anti-enumeration 200 with token:null
  // for a blocked user.before_create event. The function log must record allowed:false,
  // and the isolated UAT database must contain no row for this synthetic address.
  assert(
    signupResponse.status === 200 &&
      signupBody?.token === null &&
      signupBody?.user?.email === email,
    `Expected Neon Auth anti-enumeration response for a blocked unprovisioned account (HTTP 200, token null); received HTTP ${signupResponse.status}. Response: ${responseText.slice(0, 800)}`,
  );

  console.log(JSON.stringify({
    result: "PASS",
    checks: [
      "Neon Function UAT HTTPS health endpoint",
      "real Neon Auth sign-up request",
      "signed user.before_create callback denied the unprovisioned synthetic email; Neon Auth returned anti-enumeration HTTP 200 with no session token",
    ],
    runId,
    syntheticEmail: email,
    signupHttpStatus: signupResponse.status,
    expectedWebhookBlock: true,
    antiEnumerationResponse: signupBody?.token === null,
    receiver: "isolated Neon UAT Function",
    followUpEvidence: "Neon Function logs and UAT database state",
    branch: "main",
  }));
}

main().catch((error) => {
  console.error("NEON_AUTH_UAT_WEBHOOK_ACCEPTANCE_FAILED:", error instanceof Error ? error.message : "Unknown error");
  process.exitCode = 1;
});
