import { describe, expect, it } from "vitest";
import { validateAcceptanceDependencies } from "../acceptance-dependency-injection";

const pool = { query: async () => ({ rows: [] }), connect: async () => ({ query: async () => ({ rows: [] }), release() {} }) };
const storage = {
  status() {}, validateObjectKey() {}, validateFileMetadata() {}, presignedUpload() {},
  presignedDownload() {}, uploadObject() {}, verifyObject() {}, deleteObject() {},
};

describe("acceptance dependency injection contract", () => {
  it("rejects every non-test runtime", () => {
    expect(() => validateAcceptanceDependencies({ nodeEnv: "production", manualTrialEnabled: false, pool, storage })).toThrow(/NODE_ENV=test/);
  });
  it("rejects Manual Trial mode even when NODE_ENV is test", () => {
    expect(() => validateAcceptanceDependencies({ nodeEnv: "test", manualTrialEnabled: true, pool, storage })).toThrow(/Manual Trial/);
  });
  it("rejects missing pool capabilities", () => {
    expect(() => validateAcceptanceDependencies({ nodeEnv: "test", manualTrialEnabled: false, pool: {}, storage })).toThrow(/query\/connect pool/);
  });
  it("rejects incomplete storage adapters", () => {
    expect(() => validateAcceptanceDependencies({ nodeEnv: "test", manualTrialEnabled: false, pool, storage: { status() {} } })).toThrow(/complete storage adapter/);
  });
  it("accepts a complete test-only dependency pair", () => {
    const result = validateAcceptanceDependencies({ nodeEnv: "test", manualTrialEnabled: false, pool, storage });
    expect(result.pool).toBe(pool);
    expect(result.storage).toBe(storage);
  });
});
