import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { PrivateStorageAdapter } from "./storage.js";

const sha256 = (value: Buffer) => createHash("sha256").update(value).digest("hex");

function createStorage(fetchImpl: typeof fetch) {
  return new PrivateStorageAdapter({
    bucket: "pke-private-documents",
    region: "ap-southeast-1",
    endpoint: "https://storage.example.test",
    accessKeyId: "uat-test-access-key",
    secretAccessKey: "uat-test-secret-key-never-real",
    forcePathStyle: true,
    fetchImpl,
  });
}

describe("Neon private object storage UAT simulation/backtest", () => {
  it("creates a short-lived path-style SigV4 PUT URL without exposing secret credentials", async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    const storage = createStorage(fetchImpl);
    const result = await storage.presignedUpload(
      "SD-UAT-BACKTEST/project-1/evidence.txt",
      "text/plain",
      12,
    );
    const url = new URL(result.uploadUrl);

    expect(url.protocol).toBe("https:");
    expect(url.hostname).toBe("storage.example.test");
    expect(url.pathname).toBe("/pke-private-documents/SD-UAT-BACKTEST/project-1/evidence.txt");
    expect(url.searchParams.get("X-Amz-Algorithm")).toBe("AWS4-HMAC-SHA256");
    expect(url.searchParams.get("X-Amz-Expires")).toBe("900");
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toContain("content-type");
    expect(result.requiredHeaders).toEqual({ "Content-Type": "text/plain" });
    expect(result.uploadUrl).not.toContain("uat-test-secret-key-never-real");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("simulates the full application upload -> HEAD -> GET checksum verification flow", async () => {
    const payload = Buffer.from("PKE UAT evidence sample");
    let stored = Buffer.alloc(0);
    const calls: string[] = [];
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const method = String(init?.method || "GET").toUpperCase();
      calls.push(method);
      if (method === "PUT") {
        stored = Buffer.from(init?.body as Uint8Array);
        return new Response(null, { status: 200, headers: { etag: '"uat-etag"' } });
      }
      if (method === "HEAD") {
        return new Response(null, { status: 200, headers: { "content-length": String(stored.length), etag: '"uat-etag"' } });
      }
      if (method === "GET") return new Response(stored, { status: 200 });
      if (method === "DELETE") {
        stored = Buffer.alloc(0);
        return new Response(null, { status: 204 });
      }
      return new Response(null, { status: 405 });
    }) as unknown as typeof fetch;

    const storage = createStorage(fetchImpl);
    const result = await storage.uploadObject(
      "SD-UAT-BACKTEST/project-1/evidence.txt",
      "text/plain",
      payload,
      sha256(payload),
    );

    expect(calls).toEqual(["PUT", "HEAD", "GET"]);
    expect(result.objectKey).toBe("SD-UAT-BACKTEST/project-1/evidence.txt");
    expect(result.size).toBe(payload.length);
    expect(result.sha256).toBe(sha256(payload));
    expect(result.etag).toBe('"uat-etag"');
  });

  it("rejects checksum mismatch before issuing any provider request", async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    const storage = createStorage(fetchImpl);
    const payload = Buffer.from("evidence");
    await expect(storage.uploadObject(
      "SD-UAT-BACKTEST/project-1/evidence.txt",
      "text/plain",
      payload,
      "0".repeat(64),
    )).rejects.toThrow("Upload body checksum does not match");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("rejects traversal, unsupported MIME types, empty and oversized metadata", async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    const storage = createStorage(fetchImpl);
    await expect(storage.presignedUpload("../outside.txt", "text/plain", 1)).rejects.toThrow("path traversal");
    await expect(storage.presignedUpload("SD-UAT-BACKTEST/file.exe", "application/x-msdownload", 1)).rejects.toThrow("MIME type not allowed");
    await expect(storage.presignedUpload("SD-UAT-BACKTEST/empty.txt", "text/plain", 0)).rejects.toThrow("greater than 0");
    await expect(storage.presignedUpload("SD-UAT-BACKTEST/large.txt", "text/plain", 50 * 1024 * 1024 + 1)).rejects.toThrow("exceeds");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("fails closed when provider credentials or the explicit Neon endpoint are missing", async () => {
    const noCredentials = new PrivateStorageAdapter({
      bucket: "pke-private-documents",
      endpoint: "https://storage.example.test",
    });
    const noEndpoint = new PrivateStorageAdapter({
      bucket: "pke-private-documents",
      region: "ap-southeast-1",
      accessKeyId: "uat-test-access-key",
      secretAccessKey: "uat-test-secret-key",
    });
    expect(noCredentials.status().available).toBe(false);
    expect(noEndpoint.status().available).toBe(false);
    await expect(noCredentials.presignedDownload("SD-UAT-BACKTEST/file.txt")).rejects.toThrow("credentials not configured");
    await expect(noEndpoint.presignedUpload("SD-UAT-BACKTEST/file.txt", "text/plain", 1)).rejects.toThrow("endpoint is not configured");
  });

  it("cleans up the object when provider read-back checksum verification fails", async () => {
    const payload = Buffer.from("correct payload");
    const corrupted = Buffer.from("corrupt payload");
    let putSeen = false;
    const calls: string[] = [];
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const method = String(init?.method || "GET").toUpperCase();
      calls.push(method);
      if (method === "PUT") {
        putSeen = true;
        return new Response(null, { status: 200 });
      }
      if (method === "HEAD") {
        return new Response(null, { status: 200, headers: { "content-length": String(corrupted.length) } });
      }
      if (method === "GET") return new Response(corrupted, { status: 200 });
      if (method === "DELETE") return new Response(null, { status: 204 });
      return new Response(null, { status: 405 });
    }) as unknown as typeof fetch;

    const storage = createStorage(fetchImpl);
    await expect(storage.uploadObject(
      "SD-UAT-BACKTEST/project-1/corrupt.txt",
      "text/plain",
      payload,
      sha256(payload),
    )).rejects.toThrow("Stored object SHA-256 does not match");
    expect(putSeen).toBe(true);
    expect(calls).toEqual(["PUT", "HEAD", "GET", "DELETE"]);
  });
});
