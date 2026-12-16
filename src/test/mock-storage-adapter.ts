/**
 * Mock storage adapter for offline acceptance tests.
 */
import crypto from "node:crypto";

export type MockObject = { key: string; mimeType: string; body: Buffer; size: number; sha256: string; etag: string; createdAt: number };
export type PresignedUpload = { uploadUrl: string; method: "PUT"; headers: Record<string, string> };
export type PresignedDownload = { downloadUrl: string; expiresInSeconds: number };

export class MockStorageAdapter {
  private objects = new Map<string, MockObject>();
  private _uploadCounter = 0;
  private _downloadCounter = 0;
  private _shouldFailUpload = false;
  private _shouldFailVerify = false;

  status(): { available: boolean; bucket: string } { return { available: true, bucket: "mock-private-documents" }; }

  validateObjectKey(objectKey: string): { ok: boolean; reason?: string } {
    if (!objectKey || objectKey.startsWith("/") || objectKey.includes("..") || objectKey.length > 1024) {
      return { ok: false, reason: "Mock storage rejected an invalid object key." };
    }
    return { ok: true };
  }

  validateFileMetadata(input: { mimeType?: string; contentLength?: number; filename?: string }): { ok: boolean; reason?: string } {
    if (input.contentLength !== undefined && (!Number.isFinite(input.contentLength) || input.contentLength <= 0 || input.contentLength > 50 * 1024 * 1024)) {
      return { ok: false, reason: "Mock storage rejected invalid content length." };
    }
    if (input.filename && input.filename.includes("..")) return { ok: false, reason: "Mock storage rejected an invalid filename." };
    return { ok: true };
  }

  setFailUpload(fail: boolean): void { this._shouldFailUpload = fail; }
  setFailVerify(fail: boolean): void { this._shouldFailVerify = fail; }

  async presignedUpload(objectKey: string, mimeType: string, contentLength: number): Promise<PresignedUpload> {
    if (this._shouldFailUpload) throw new Error("Mock storage: upload failed (injected)");
    this._uploadCounter++;
    return { uploadUrl: `mock://upload/${encodeURIComponent(objectKey)}`, method: "PUT", headers: { "Content-Type": mimeType, "Content-Length": String(contentLength) } };
  }

  async uploadObject(objectKey: string, mimeType: string, body: Buffer, expectedSha256: string): Promise<{ objectKey: string; size: number; sha256: string; etag?: string }> {
    if (this._shouldFailUpload) throw new Error("Mock storage: upload failed (injected)");
    this._uploadCounter++;
    const actualSha256 = crypto.createHash("sha256").update(body).digest("hex");
    if (actualSha256 !== expectedSha256) throw new Error(`Mock storage: SHA-256 mismatch. Expected ${expectedSha256}, got ${actualSha256}.`);
    const obj: MockObject = { key: objectKey, mimeType, body: Buffer.from(body), size: body.length, sha256: actualSha256, etag: `"${actualSha256.slice(0, 32)}"`, createdAt: Date.now() };
    this.objects.set(objectKey, obj);
    return { objectKey, size: obj.size, sha256: obj.sha256, etag: obj.etag };
  }

  async verifyObject(objectKey: string, expectedSize: number, expectedSha256: string): Promise<{ objectKey: string; size: number; sha256: string; etag?: string }> {
    if (this._shouldFailVerify) throw new Error("Mock storage: verify failed (injected)");
    const obj = this.objects.get(objectKey);
    if (!obj) throw new Error(`Mock storage: object not found: ${objectKey}`);
    if (obj.size !== expectedSize) throw new Error(`Mock storage: size mismatch for ${objectKey}. Expected ${expectedSize}, got ${obj.size}.`);
    if (obj.sha256 !== expectedSha256) throw new Error(`Mock storage: SHA-256 mismatch for ${objectKey}. Expected ${expectedSha256}, got ${obj.sha256}.`);
    return { objectKey, size: obj.size, sha256: obj.sha256, etag: obj.etag };
  }

  async deleteObject(objectKey: string): Promise<void> {
    if (!this.objects.has(objectKey)) throw new Error(`Mock storage: object not found for deletion: ${objectKey}`);
    this.objects.delete(objectKey);
  }

  async presignedDownload(objectKey: string): Promise<PresignedDownload> {
    const obj = this.objects.get(objectKey);
    if (!obj) throw new Error(`Mock storage: object not found for download: ${objectKey}`);
    this._downloadCounter++;
    return { downloadUrl: `mock://download/${encodeURIComponent(objectKey)}`, expiresInSeconds: 300 };
  }

  hasObject(objectKey: string): boolean { return this.objects.has(objectKey); }
  getObject(objectKey: string): MockObject | undefined { return this.objects.get(objectKey); }
  get keys(): string[] { return Array.from(this.objects.keys()); }
  get objectCount(): number { return this.objects.size; }
  get uploadCount(): number { return this._uploadCounter; }
  get downloadCount(): number { return this._downloadCounter; }
  clear(): void { this.objects.clear(); this._uploadCounter = 0; this._downloadCounter = 0; this._shouldFailUpload = false; this._shouldFailVerify = false; }
}
