import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AcceptanceApiPoolAdapter } from "./acceptance-api-pool-adapter";
import { MockStorageAdapter } from "./mock-storage-adapter";

process.env.VERCEL = process.env.VERCEL || "1";
const { app, configureAcceptanceDependencies } = await import("../index.js");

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

  it("serves the real health handler through the injected pool without a database connection", async () => {
    const response = await fetch(`${baseUrl}/api/v1/health`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: "ok", database: "connected" });
    expect(statements).toContain("SELECT 1 as healthy");
    expect(storage.status()).toMatchObject({ available: true, bucket: "mock-private-documents" });
  });
});
