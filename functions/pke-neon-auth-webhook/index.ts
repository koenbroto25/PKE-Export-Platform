import { createHash } from "node:crypto";
import { Pool } from "pg";
import { attachDatabasePool } from "@neon/functions";
import { verifyNeonAuthWebhook } from "../../src/neon-auth-webhook.ts";

const EXPECTED_UAT_BRANCH_ID = "br-silent-shadow-b3oyv0t0";
const MAX_BODY_BYTES = 1024 * 1024;
const DATABASE_URL = process.env.DATABASE_URL;
const JWKS_URL = process.env.NEON_AUTH_JWKS_URL;
const BRANCH_ID = process.env.NEON_BRANCH_ID;

if (BRANCH_ID !== EXPECTED_UAT_BRANCH_ID) {
  throw new Error("PKE Neon Auth webhook is restricted to its isolated UAT branch.");
}
if (!DATABASE_URL || !JWKS_URL) {
  throw new Error("Neon Function requires branch-scoped DATABASE_URL and NEON_AUTH_JWKS_URL.");
}

const pool = new Pool({
  connectionString: DATABASE_URL,
  max: 3,
  connectionTimeoutMillis: 4000,
  idleTimeoutMillis: 15000,
  statement_timeout: 4200,
  query_timeout: 4500,
  application_name: "pke-neon-auth-webhook-uat",
});
attachDatabasePool(pool);
pool.on("error", (error: Error & { code?: string }) => {
  console.error("PKE Neon Auth webhook pool error", error.code || "UNKNOWN");
});

function json(body: Record<string, unknown>, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extraHeaders,
    },
  });
}

async function readRawBody(request: Request): Promise<string> {
  const contentLength = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    throw new Error("BODY_TOO_LARGE");
  }
  if (!request.body) throw new Error("EMPTY_BODY");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const item = await reader.read();
      if (item.done) break;
      total += item.value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new Error("BODY_TOO_LARGE");
      }
      chunks.push(item.value);
    }
  } finally {
    reader.releaseLock();
  }
  if (total === 0) throw new Error("EMPTY_BODY");
  const bytes = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

async function dispatchWebhook(
  eventType: string,
  eventId: string,
  user: Record<string, unknown>,
  rawBody: string,
) {
  const email = typeof user.email === "string" ? user.email.trim().toLowerCase() : "";
  const authUserId = typeof user.id === "string" ? user.id : null;
  const name = typeof user.name === "string" ? user.name : null;

  if (!email) throw new Error("WEBHOOK_EMAIL_REQUIRED");
  if (authUserId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(authUserId)) {
    throw new Error("WEBHOOK_AUTH_USER_ID_INVALID");
  }

  const payloadHash = eventType === "user.created"
    ? createHash("sha256").update(rawBody, "utf8").digest("hex")
    : null;

  const { rows } = await pool.query(
    "SELECT allowed, receipt_state, link_state " +
      "FROM public.pke_auth_webhook_dispatch(" +
      "$1::text, $2::text, $3::uuid, $4::text, $5::text, $6::text)",
    [eventType, eventId, authUserId, email, name, payloadHash],
  );

  if (!rows[0]) throw new Error("WEBHOOK_DISPATCH_EMPTY_RESULT");
  return rows[0] as {
    allowed: boolean;
    receipt_state: string | null;
    link_state: string | null;
  };
}

const handler = {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "POST") {
      return json({ error: "method_not_allowed" }, 405, { allow: "POST" });
    }

    let rawBody: string;
    try {
      rawBody = await readRawBody(request);
    } catch (error) {
      const code = error instanceof Error ? error.message : "BODY_READ_FAILED";
      return json({ error: code === "BODY_TOO_LARGE" ? "payload_too_large" : "invalid_request_body" },
        code === "BODY_TOO_LARGE" ? 413 : 400);
    }

    let event;
    try {
      const headers = Object.fromEntries(request.headers.entries()) as Record<string, string>;
      event = await verifyNeonAuthWebhook(rawBody, headers, { jwksUrl: JWKS_URL });
    } catch {
      return json({ error: "invalid_webhook_signature_or_payload" }, 401);
    }

    if (event.eventType !== "user.before_create" && event.eventType !== "user.created") {
      return json({ error: "unsupported_event_type" }, 400);
    }

    const userValue = event.payload.user;
    if (!userValue || typeof userValue !== "object" || Array.isArray(userValue)) {
      return json({ error: "invalid_user_payload" }, 400);
    }

    try {
      const result = await dispatchWebhook(
        event.eventType,
        event.eventId,
        userValue as Record<string, unknown>,
        rawBody,
      );

      if (event.eventType === "user.before_create") {
        const allowed = result.allowed === true;
        return json(allowed
          ? { allowed: true }
          : {
              allowed: false,
              error_message: "Akun harus diprovisikan terlebih dahulu oleh Admin PKE.",
              error_code: "PKE_ADMIN_PROVISION_REQUIRED",
            });
      }

      return json({
        ok: true,
        receiptState: result.receipt_state || "pending",
        linkState: result.link_state || "pending_reconciliation",
      });
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error
        ? String((error as { code?: unknown }).code || "UNKNOWN")
        : "UNKNOWN";
      console.error("PKE Neon Auth webhook database dispatch failed", code);
      return json(
        { error: "webhook_processing_unavailable" },
        503,
        { "retry-after": "1" },
      );
    }
  },
};

export default handler;
