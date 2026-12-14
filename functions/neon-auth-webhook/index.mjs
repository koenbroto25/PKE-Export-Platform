// PKE Neon Auth webhook receiver; deployed only to the isolated UAT Neon branch.
import crypto from "node:crypto";
import pg from "pg";

const { Pool } = pg;

const EXPECTED_UAT_BRANCH_ID = "br-silent-shadow-b3oyv0t0";
if (process.env.NEON_BRANCH_ID !== EXPECTED_UAT_BRANCH_ID) {
  throw new Error("PKE Neon Auth webhook is restricted to its isolated UAT branch.");
}
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});
pool.on("error", (error) => {
  console.error("postgres_pool_idle_error", error?.code || "UNKNOWN");
});

const MAX_BODY_BYTES = 1024 * 1024;
const MAX_SKEW_MS = 5 * 60 * 1000;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function decodeProtectedHeader(value) {
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function verifyWebhook(rawBody, headers) {
  const signature = headers.get("neon-better-auth-signature") || headers.get("x-neon-signature");
  const kid = headers.get("neon-better-auth-signature-kid") || headers.get("x-neon-signature-kid");
  const timestampRaw = headers.get("neon-better-auth-timestamp") || headers.get("x-neon-timestamp");

  if (!signature || !kid || !timestampRaw || signature.length > 8192 || kid.length > 256) {
    throw new Error("missing_signature_headers");
  }
  const timestamp = Number(timestampRaw);
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0 || Math.abs(Date.now() - timestamp) > MAX_SKEW_MS) {
    throw new Error("invalid_timestamp");
  }
  if (!rawBody || Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    throw new Error("invalid_body_size");
  }

  const parts = signature.split(".");
  if (parts.length !== 3 || parts[1] !== "" || !parts[0] || !parts[2]) {
    throw new Error("invalid_detached_jws");
  }
  const protectedHeader = decodeProtectedHeader(parts[0]);
  if (!protectedHeader || protectedHeader.alg !== "EdDSA" || protectedHeader.kid !== kid) {
    throw new Error("invalid_jws_header");
  }

  const jwksUrl = new URL(process.env.NEON_AUTH_JWKS_URL || "");
  if (jwksUrl.protocol !== "https:") throw new Error("invalid_jwks_url");
  const jwksResponse = await fetch(jwksUrl, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(5_000),
  });
  if (!jwksResponse.ok) throw new Error("jwks_unavailable");

  const jwks = await jwksResponse.json();
  const jwk = Array.isArray(jwks?.keys) ? jwks.keys.find((key) => key.kid === kid) : null;
  if (!jwk || jwk.kty !== "OKP" || jwk.crv !== "Ed25519" || typeof jwk.x !== "string") {
    throw new Error("signing_key_not_found");
  }

  const payloadB64 = Buffer.from(rawBody, "utf8").toString("base64url");
  const detachedPayload = Buffer.from(timestampRaw + "." + payloadB64, "utf8").toString("base64url");
  const signingInput = parts[0] + "." + detachedPayload;
  const publicKey = crypto.createPublicKey({ key: jwk, format: "jwk" });
  const valid = crypto.verify(
    null,
    Buffer.from(signingInput, "utf8"),
    publicKey,
    Buffer.from(parts[2], "base64url"),
  );
  if (!valid) throw new Error("signature_invalid");

  const payload = JSON.parse(rawBody);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("invalid_payload");
  const eventId = payload.event_id;
  const eventType = payload.event_type;
  if (typeof eventId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(eventId)) {
    throw new Error("invalid_event_id");
  }
  if (typeof eventType !== "string" || !/^[a-z][a-z0-9_.-]{0,99}$/.test(eventType)) {
    throw new Error("invalid_event_type");
  }
  const legacyId = headers.get("x-neon-event-id");
  const legacyType = headers.get("x-neon-event-type");
  if ((legacyId && legacyId !== eventId) || (legacyType && legacyType !== eventType)) {
    throw new Error("event_header_mismatch");
  }
  return { eventId, eventType, payload };
}

const handler = {
  async fetch(request) {
    if (request.method === "GET") return json({ ok: true });
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);

    let rawBody;
    try {
      rawBody = await request.text();
    } catch {
      return json({ error: "invalid_body" }, 400);
    }

    let event;
    try {
      event = await verifyWebhook(rawBody, request.headers);
    } catch (error) {
      console.warn("neon_auth_webhook_rejected", error?.message || "verification_failed");
      return json({ error: "invalid_webhook" }, 401);
    }

    if (!["user.before_create", "user.created"].includes(event.eventType)) {
      return json({ ok: true, ignored: true }, 202);
    }

    const user = event.payload.user;
    if (!user || typeof user.email !== "string") return json({ error: "invalid_user_payload" }, 400);
    const isCreated = event.eventType === "user.created";
    if (isCreated && (
      typeof user.id !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(user.id)
    )) {
      return json({ error: "invalid_user_id" }, 400);
    }

    const payloadHash = isCreated
      ? crypto.createHash("sha256").update(rawBody, "utf8").digest("hex")
      : null;

    try {
      const result = await pool.query(
        "SELECT * FROM public.pke_auth_webhook_dispatch($1::text,$2::text,$3::uuid,$4::text,$5::text,$6::text)",
        [
          event.eventType,
          event.eventId,
          isCreated ? user.id : null,
          user.email,
          typeof user.name === "string" ? user.name : null,
          payloadHash,
        ],
      );
      const row = result.rows[0] || {};
      console.warn("neon_auth_webhook_decision", {
        eventType: event.eventType,
        eventId: event.eventId,
        allowed: row.allowed === true,
        receiptState: row.receipt_state || null,
      });
      if (!isCreated) {
        return json(row.allowed === true
          ? { allowed: true }
          : {
              allowed: false,
              error_message: "Akun harus diprovisikan terlebih dahulu oleh Admin PKE.",
              error_code: "PKE_ADMIN_PROVISION_REQUIRED",
            });
      }
      return json({
        ok: true,
        receiptState: row.receipt_state || "pending",
        linkState: row.link_state || "pending_reconciliation",
      });
    } catch (error) {
      console.error("neon_auth_webhook_database_failure", error?.code || "UNKNOWN");
      return json({ error: "provisioning_validation_unavailable" }, 503);
    }
  },
};

export default handler;
