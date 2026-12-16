import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AcceptanceApiPoolAdapter } from "./acceptance-api-pool-adapter";
import { MockStorageAdapter } from "./mock-storage-adapter";

// Set required env vars before importing the app module.
// The stale src/index.js calls process.exit(1) when these are missing;
// src/index.ts uses recordRuntimeStartupFailure (non-fatal) instead.
// We import from the TypeScript source to get configureAcceptanceDependencies.
process.env.VERCEL = process.env.VERCEL || "1";
process.env.NODE_ENV = process.env.NODE_ENV || "test";
process.env.DATABASE_URL = process.env.DATABASE_URL || "postgresql://test:test@localhost:5432/test";
process.env.NEON_AUTH_BASE_URL = process.env.NEON_AUTH_BASE_URL || "https://test.neonauth.example.com";
process.env.NEON_AUTH_JWKS_URL = process.env.NEON_AUTH_JWKS_URL || "https://test.neonauth.example.com/.well-known/jwks.json";
const { app, configureAcceptanceDependencies } = await import("../index.ts");

describe("real API acceptance dependency injection smoke", () => {
  let server: ReturnType<typeof app.listen> | undefined;
  let baseUrl = "";
  const statements: string[] = [];
  const pool = new AcceptanceApiPoolAdapter({
    query: async (sql: string) => {
      statements.push(sql.trim());
      return { rows: [] };
    },
  });
  const storage = new MockStorageAdapter();

  beforeAll(async () => {
    configureAcceptanceDependencies({ pool, storage });
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Acceptance API test server did not bind to a TCP port.");
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    if (server?.listening) await new Promise<void>((resolve, reject) => server!.close((error) => error ? reject(error) : resolve()));
    pool.assertClean();
  });


  it("rejects anonymous and invalid-token requests at the real P1/P3/P6 HTTP route boundaries", async () => {
    const routes = [
      { method: "POST", path: "/api/v1/projects/00000000-0000-4000-8000-000000000001/shipments" },
      { method: "GET", path: "/api/v1/cost-obligations" },
      { method: "POST", path: "/api/v1/cost-obligations" },
      { method: "POST", path: "/api/v1/reports/runs/00000000-0000-4000-8000-000000000002/process" },
    ] as const;

    for (const route of routes) {
      const anonymous = await fetch(baseUrl + route.path, { method: route.method });
      expect(anonymous.status, `anonymous ${route.method} ${route.path}`).toBe(401);

      const invalidToken = await fetch(baseUrl + route.path, {
        method: route.method,
        headers: { authorization: "Bearer not-a-valid-jwt" },
      });
      expect(invalidToken.status, `invalid-token ${route.method} ${route.path}`).toBe(401);
    }

    pool.assertClean();
  });

  it("serves the real health handler through the injected pool without a database connection", async () => {
    const response = await fetch(`${baseUrl}/api/v1/health`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: "ok", database: "connected" });
    expect(statements).toContain("SELECT 1 as healthy");
    expect(storage.status()).toMatchObject({ available: true, bucket: "mock-private-documents" });
  });
});
