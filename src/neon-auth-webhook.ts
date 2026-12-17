import crypto from "node:crypto";

export interface NeonAuthWebhookHeaders {
  "neon-better-auth-signature"?: string;
  "neon-better-auth-signature-kid"?: string;
  "neon-better-auth-timestamp"?: string;
  // Deprecated provider header aliases remain accepted during rollout.
  "x-neon-signature"?: string;
  "x-neon-signature-kid"?: string;
  "x-neon-timestamp"?: string;
  "x-neon-event-type"?: string;
  "x-neon-event-id"?: string;
}

export interface VerifiedNeonAuthWebhook {
  eventId: string;
  eventType: string;
  timestamp: number;
  payload: Record<string, unknown>;
}

interface VerifyOptions {
  jwksUrl: string;
  nowMs?: number;
  toleranceMs?: number;
  fetchImpl?: typeof fetch;
}

const DEFAULT_TOLERANCE_MS = 5 * 60 * 1000;
const MAX_BODY_BYTES = 1024 * 1024;
const MAX_EVENT_ID_LENGTH = 128;

function readHeader(
  headers: NeonAuthWebhookHeaders,
  currentName: keyof NeonAuthWebhookHeaders,
  deprecatedName: keyof NeonAuthWebhookHeaders,
): string | undefined {
  const current = headers[currentName];
  const deprecated = headers[deprecatedName];
  const value = typeof current === "string" && current.trim()
    ? current.trim()
    : typeof deprecated === "string" && deprecated.trim()
      ? deprecated.trim()
      : undefined;
  return value;
}

function decodeBase64UrlJson(value: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
  } catch {
    throw new Error("Invalid webhook protected header.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Invalid webhook protected header.");
  }
  return parsed as Record<string, unknown>;
}

export async function verifyNeonAuthWebhook(
  rawBody: string,
  headers: NeonAuthWebhookHeaders,
  options: VerifyOptions,
): Promise<VerifiedNeonAuthWebhook> {
  const signature = readHeader(headers, "neon-better-auth-signature", "x-neon-signature");
  const kid = readHeader(headers, "neon-better-auth-signature-kid", "x-neon-signature-kid");
  const timestampRaw = readHeader(headers, "neon-better-auth-timestamp", "x-neon-timestamp");

  if (!signature || !kid || !timestampRaw) {
    throw new Error("Required Neon Auth webhook signature headers are missing.");
  }
  if (!rawBody || Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    throw new Error("Webhook body is empty or too large.");
  }
  if (signature.length > 8192 || kid.length > 256 || timestampRaw.length > 32) {
    throw new Error("Neon Auth webhook signature headers are invalid.");
  }

  const timestamp = Number(timestampRaw);
  if (!Number.isSafeInteger(timestamp) || timestamp <= 0) {
    throw new Error("Invalid webhook timestamp.");
  }
  const nowMs = options.nowMs ?? Date.now();
  const toleranceMs = options.toleranceMs ?? DEFAULT_TOLERANCE_MS;
  if (!Number.isFinite(toleranceMs) || toleranceMs < 0 || Math.abs(nowMs - timestamp) > toleranceMs) {
    throw new Error("Webhook timestamp is outside the accepted window.");
  }

  const parts = signature.split(".");
  if (parts.length !== 3 || parts[1] !== "" || !parts[0] || !parts[2]) {
    throw new Error("Expected a detached JWS signature.");
  }
  const protectedHeader = decodeBase64UrlJson(parts[0]);
  if (protectedHeader.alg !== "EdDSA" || protectedHeader.kid !== kid) {
    throw new Error("Webhook signature algorithm or key id is invalid.");
  }

  const jwks = new URL(options.jwksUrl);
  if (jwks.protocol !== "https:") {
    throw new Error("Neon Auth JWKS URL must use HTTPS.");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  let jwksResponse: Response;
  try {
    jwksResponse = await (options.fetchImpl ?? fetch)(jwks.toString(), {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
  if (!jwksResponse.ok) throw new Error("Neon Auth signing keys are unavailable.");

  const jwksPayload: unknown = await jwksResponse.json();
  if (!jwksPayload || typeof jwksPayload !== "object" || !Array.isArray((jwksPayload as any).keys)) {
    throw new Error("Neon Auth signing keys response is invalid.");
  }
  const jwk = (jwksPayload as { keys: Array<Record<string, unknown>> }).keys.find((key) => key.kid === kid);
  if (!jwk || jwk.kty !== "OKP" || jwk.crv !== "Ed25519" || typeof jwk.x !== "string") {
    throw new Error("Matching Ed25519 signing key was not found.");
  }

  // Neon signs the exact raw request body and timestamp using a detached Ed25519 JWS.
  const payloadB64 = Buffer.from(rawBody, "utf8").toString("base64url");
  const signaturePayloadB64 = Buffer.from(timestampRaw + "." + payloadB64, "utf8").toString("base64url");
  const signingInput = parts[0] + "." + signaturePayloadB64;
  const publicKey = crypto.createPublicKey({ key: jwk as JsonWebKey, format: "jwk" });
  const valid = crypto.verify(
    null,
    Buffer.from(signingInput, "utf8"),
    publicKey,
    Buffer.from(parts[2], "base64url"),
  );
  if (!valid) throw new Error("Neon Auth webhook signature is invalid.");

  // Parse only after the signature has been verified.
  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    throw new Error("Webhook body is not valid JSON.");
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("Webhook payload must be an object.");
  }

  const event = payload as Record<string, unknown>;
  const eventId = event.event_id;
  const eventType = event.event_type;
  if (
    typeof eventId !== "string" ||
    eventId.length < 1 ||
    eventId.length > MAX_EVENT_ID_LENGTH ||
    !/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(eventId)
  ) {
    throw new Error("Webhook event id is invalid.");
  }
  if (
    typeof eventType !== "string" ||
    eventType.length < 1 ||
    eventType.length > 100 ||
    !/^[a-z][a-z0-9_.-]*$/.test(eventType)
  ) {
    throw new Error("Webhook event type is invalid.");
  }

  // Older X-Neon deliveries included event metadata headers; if present, they
  // must agree with the signed body. Current Neon-Better-Auth deliveries use
  // the signed JSON body as the authoritative source for both values.
  const legacyEventId = headers["x-neon-event-id"];
  const legacyEventType = headers["x-neon-event-type"];
  if ((legacyEventId && legacyEventId !== eventId) || (legacyEventType && legacyEventType !== eventType)) {
    throw new Error("Deprecated webhook event headers do not match the signed payload.");
  }

  return { eventId, eventType, timestamp, payload: event };
}

/**
 * Converts a verified Neon Auth provider event identifier to the UUID-shaped
 * correlation value required by the existing Production identity-link RPC.
 *
 * Native UUID event IDs are preserved. Opaque provider IDs are mapped to a
 * deterministic, event-type-namespaced UUIDv8 so webhook retries produce the
 * same value. This is a backwards-compatible database correlation key, not an
 * authentication token or a substitute for a durable provider-event receipt.
 */
export function toStableNeonAuthEventUuid(eventType: string, eventId: string): string {
  if (!/^[a-z][a-z0-9_.-]{0,99}$/.test(eventType)) {
    throw new Error("Neon Auth webhook event type is invalid.");
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(eventId)) {
    throw new Error("Neon Auth webhook event id is invalid.");
  }

  const nativeUuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (nativeUuidPattern.test(eventId)) return eventId.toLowerCase();

  const digest = crypto.createHash("sha256")
    .update("pke:neon-auth-event:v1|", "utf8")
    .update(eventType, "utf8")
    .update("|", "utf8")
    .update(eventId, "utf8")
    .digest();
  const bytes = Buffer.from(digest.subarray(0, 16));
  // RFC 9562 UUIDv8 custom format with RFC variant bits.
  bytes[6] = (bytes[6] & 0x0f) | 0x80;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join("-");
}
