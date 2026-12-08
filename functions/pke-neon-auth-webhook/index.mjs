import { createHash, createPublicKey, verify } from "node:crypto";

const MAX_BODY_BYTES = 1024 * 1024;
const MAX_AGE_MS = 5 * 60 * 1000;
const MAX_EVENT_ID_LENGTH = 128;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function decodeBase64UrlJson(value) {
  let parsed;
  try {
    parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
  } catch {
    throw new Error("invalid protected header");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("invalid protected header");
  }
  return parsed;
}

async function verifyWebhook(rawBody, headers) {
  const signature = headers.get("neon-better-auth-signature");
  const kid = headers.get("neon-better-auth-signature-kid");
  const timestampRaw = headers.get("neon-better-auth-timestamp");
  const headerEventType = headers.get("neon-better-auth-event-type");
  const headerEventId = headers.get("neon-better-auth-event-id");

  if (!signature || !kid || !timestampRaw) throw new Error("missing signed Neon headers");
  if (!rawBody || Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) throw new Error("empty or oversized body");

  const timestamp = Number(timestampRaw);
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0 || Math.abs(Date.now() - timestamp) > MAX_AGE_MS) {
    throw new Error("stale or invalid webhook timestamp");
  }

  const parts = signature.split(".");
  if (parts.length !== 3 || parts[1] !== "" || !parts[0] || !parts[2]) {
    throw new Error("invalid detached JWS");
  }
  const protectedHeader = decodeBase64UrlJson(parts[0]);
  if (protectedHeader.alg !== "EdDSA" || protectedHeader.kid !== kid) {
    throw new Error("unsupported signature header");
  }

  const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
  if (!jwksUrl) throw new Error("Neon Auth JWKS URL is unavailable");
  const jwksResponse = await fetch(jwksUrl, { headers: { accept: "application/json" } });
  if (!jwksResponse.ok) throw new Error("Neon Auth signing keys are unavailable");

  const jwks = await jwksResponse.json();
  const jwk = Array.isArray(jwks.keys) ? jwks.keys.find((key) => key.kid === kid) : null;
  if (!jwk || jwk.kty !== "OKP" || jwk.crv !== "Ed25519" || typeof jwk.x !== "string") {
    throw new Error("matching Ed25519 signing key not found");
  }

  const payloadB64 = Buffer.from(rawBody, "utf8").toString("base64url");
  const signaturePayloadB64 = Buffer.from(timestampRaw + "." + payloadB64, "utf8").toString("base64url");
  const signingInput = parts[0] + "." + signaturePayloadB64;
  const publicKey = createPublicKey({ key: jwk, format: "jwk" });
  const valid = verify(
    null,
    Buffer.from(signingInput, "utf8"),
    publicKey,
    Buffer.from(parts[2], "base64url"),
  );
  if (!valid) throw new Error("invalid Neon Auth webhook signature");

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    throw new Error("invalid JSON body");
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new Error("invalid event payload");

  const eventId = payload.event_id;
  const eventType = payload.event_type;
  if (typeof eventId !== "string" || eventId.length < 1 || eventId.length > MAX_EVENT_ID_LENGTH ||
      !/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(eventId)) throw new Error("invalid event id");
  if (typeof eventType !== "string" || eventType.length < 1 || eventType.length > 100 ||
      !/^[a-z][a-z0-9_.-]*$/.test(eventType)) throw new Error("invalid event type");
  if (headerEventId && headerEventId !== eventId) throw new Error("event id header/body mismatch");
  if (headerEventType && headerEventType !== eventType) throw new Error("event type header/body mismatch");

  return { eventId, eventType, payload };
}

async function dispatchEvent(event, rawBody) {
  const dataApiUrl = process.env.NEON_DATA_API_URL;
  const sharedSecret = process.env.PKE_AUTH_WEBHOOK_SHARED_SECRET;
  if (!dataApiUrl || !sharedSecret || sharedSecret.length < 32) {
    throw new Error("Neon webhook receiver is not configured");
  }
  const user = event.payload.user && typeof event.payload.user === "object" ? event.payload.user : {};
  const payloadHash = createHash("sha256").update(rawBody, "utf8").digest("hex");
  const body = {
    p_event_type: event.eventType,
    p_event_id: event.eventId,
    p_auth_user_id: typeof user.id === "string" ? user.id : null,
    p_email: typeof user.email === "string" ? user.email : null,
    p_name: typeof user.name === "string" ? user.name : null,
    p_payload_sha256: event.eventType === "user.created" ? payloadHash : null,
    p_shared_secret: sharedSecret,
  };
  const endpoint = dataApiUrl.replace(/\/+$/, "") + "/rpc/pke_auth_webhook_dispatch";
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(body),
  });
  const responseText = await response.text();
  if (!response.ok) {
    throw new Error("Neon Data API webhook RPC failed with HTTP " + response.status);
  }
  let rows;
  try {
    rows = JSON.parse(responseText);
  } catch {
    throw new Error("Neon Data API returned invalid JSON");
  }
  const row = Array.isArray(rows) ? rows[0] : rows;
  if (!row || typeof row !== "object") throw new Error("Neon Data API returned an empty RPC result");
  return row;
}

const handler = {
  async fetch(request) {
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
    const rawBody = await request.text();
    let event;
    try {
      event = await verifyWebhook(rawBody, request.headers);
    } catch (error) {
      return json({ error: "invalid_webhook_signature_or_payload" }, 401);
    }

    if (event.eventType !== "user.before_create" && event.eventType !== "user.created") {
      return json({ error: "unsupported_event_type" }, 400);
    }

    try {
      const result = await dispatchEvent(event, rawBody);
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
      return json({ error: "webhook_processing_unavailable" }, 503);
    }
  },
};

export default handler;
