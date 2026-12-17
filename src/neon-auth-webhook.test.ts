import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { toStableNeonAuthEventUuid, verifyNeonAuthWebhook } from "./neon-auth-webhook.js";

const kid = "test-ed25519-key";
const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
const jwk = { ...(publicKey.export({ format: "jwk" }) as Record<string, unknown>), kid, alg: "EdDSA", use: "sig" };

function signedRequest(
  payload: Record<string, unknown>,
  timestamp = Date.now(),
  headerMode: "current" | "deprecated" = "current",
) {
  const rawBody = JSON.stringify(payload);
  const protectedHeader = Buffer.from(JSON.stringify({ alg: "EdDSA", typ: "JWS", kid })).toString("base64url");
  const timestampRaw = String(timestamp);
  const payloadB64 = Buffer.from(rawBody, "utf8").toString("base64url");
  const signaturePayloadB64 = Buffer.from(timestampRaw + "." + payloadB64, "utf8").toString("base64url");
  const signingInput = protectedHeader + "." + signaturePayloadB64;
  const signature = crypto.sign(null, Buffer.from(signingInput), privateKey).toString("base64url");
  const value = protectedHeader + ".." + signature;

  const headers = headerMode === "current"
    ? {
        "neon-better-auth-signature": value,
        "neon-better-auth-signature-kid": kid,
        "neon-better-auth-timestamp": timestampRaw,
      }
    : {
        "x-neon-signature": value,
        "x-neon-signature-kid": kid,
        "x-neon-timestamp": timestampRaw,
        "x-neon-event-type": String(payload.event_type),
        "x-neon-event-id": String(payload.event_id),
      };

  return { rawBody, headers };
}

const fetchImpl = (async () => new Response(JSON.stringify({ keys: [jwk] }), {
  status: 200,
  headers: { "Content-Type": "application/json" },
})) as typeof fetch;

const modernEventId = "evt_01J8KQ9Y7M4A3B2C1D";
const basePayload = {
  event_id: modernEventId,
  event_type: "user.created",
  timestamp: new Date().toISOString(),
  user: {
    id: "a1b2c3d4-e5f6-4789-8abc-ef1234567890",
    email: "new.user@example.com",
    name: "New User",
  },
};

const options = {
  jwksUrl: "https://auth.example.test/.well-known/jwks.json",
  nowMs: 1_800_000_000_000,
  fetchImpl,
};

describe("Neon Auth detached webhook signature verification", () => {
  it("accepts the current Neon-Better-Auth headers and body event metadata", async () => {
    const request = signedRequest(basePayload, options.nowMs);
    const verified = await verifyNeonAuthWebhook(request.rawBody, request.headers, options);
    expect(verified.eventId).toBe(modernEventId);
    expect(verified.eventType).toBe("user.created");
    expect((verified.payload.user as Record<string, unknown>).email).toBe("new.user@example.com");
  });

  it("accepts deprecated X-Neon headers during provider migration", async () => {
    const payload = { ...basePayload, event_id: "550e8400-e29b-41d4-a716-446655440000" };
    const request = signedRequest(payload, options.nowMs, "deprecated");
    const verified = await verifyNeonAuthWebhook(request.rawBody, request.headers, options);
    expect(verified.eventId).toBe(payload.event_id);
    expect(verified.eventType).toBe("user.created");
  });

  it("rejects a modified body", async () => {
    const request = signedRequest(basePayload, options.nowMs);
    await expect(verifyNeonAuthWebhook(request.rawBody + " ", request.headers, options))
      .rejects.toThrow(/signature is invalid/i);
  });

  it("rejects stale timestamps before fetching signing keys", async () => {
    const request = signedRequest(basePayload, 1_700_000_000_000);
    await expect(verifyNeonAuthWebhook(request.rawBody, request.headers, {
      ...options,
      nowMs: 1_800_000_000_000,
      fetchImpl: (async () => { throw new Error("must not fetch"); }) as typeof fetch,
    })).rejects.toThrow(/outside the accepted window/i);
  });

  it("rejects deprecated event headers that disagree with the signed body", async () => {
    const request = signedRequest(basePayload, options.nowMs, "deprecated");
    request.headers["x-neon-event-type"] = "user.deleted";
    await expect(verifyNeonAuthWebhook(request.rawBody, request.headers, options))
      .rejects.toThrow(/do not match/i);
  });

  it("rejects an unsupported signing algorithm", async () => {
    const request = signedRequest(basePayload, options.nowMs);
    const [header, , sig] = request.headers["neon-better-auth-signature"].split(".");
    const badHeader = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWS", kid })).toString("base64url");
    request.headers["neon-better-auth-signature"] = badHeader + ".." + sig;
    await expect(verifyNeonAuthWebhook(request.rawBody, request.headers, options))
      .rejects.toThrow(/algorithm or key id/i);
  });

  it("rejects unknown signing keys", async () => {
    const request = signedRequest(basePayload, options.nowMs);
    const unknownJwksFetch = (async () => new Response(JSON.stringify({ keys: [] }), { status: 200 })) as typeof fetch;
    await expect(verifyNeonAuthWebhook(request.rawBody, request.headers, {
      ...options,
      fetchImpl: unknownJwksFetch,
    })).rejects.toThrow(/signing key was not found/i);
  });

  it("rejects non-HTTPS JWKS endpoints", async () => {
    const request = signedRequest(basePayload, options.nowMs);
    await expect(verifyNeonAuthWebhook(request.rawBody, request.headers, {
      ...options,
      jwksUrl: "http://auth.example.test/jwks",
    })).rejects.toThrow(/HTTPS/i);
  });


  it("maps opaque provider event IDs to stable UUIDv8 compatibility keys", () => {
    const first = toStableNeonAuthEventUuid("user.created", modernEventId);
    const retry = toStableNeonAuthEventUuid("user.created", modernEventId);
    expect(first).toBe(retry);
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("keeps event types in separate namespaces for opaque provider IDs", () => {
    expect(toStableNeonAuthEventUuid("user.created", modernEventId))
      .not.toBe(toStableNeonAuthEventUuid("user.before_create", modernEventId));
  });

  it("preserves a provider event ID that is already a UUID", () => {
    const uuid = "550E8400-E29B-41D4-A716-446655440000";
    expect(toStableNeonAuthEventUuid("user.created", uuid)).toBe(uuid.toLowerCase());
  });

  it("rejects malformed provider event IDs before creating a compatibility key", () => {
    expect(() => toStableNeonAuthEventUuid("user.created", "contains spaces"))
      .toThrow(/event id is invalid/i);
    expect(() => toStableNeonAuthEventUuid("USER.CREATED", modernEventId))
      .toThrow(/event type is invalid/i);
  });

  it("rejects malformed event identifiers", async () => {
    const payload = { ...basePayload, event_id: "contains spaces" };
    const request = signedRequest(payload, options.nowMs);
    await expect(verifyNeonAuthWebhook(request.rawBody, request.headers, options))
      .rejects.toThrow(/event id is invalid/i);
  });
});
