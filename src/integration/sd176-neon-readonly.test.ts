import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Pool, type PoolClient } from "pg";

const DATABASE_URL = process.env.DATABASE_URL;
let pool: Pool;
let client: PoolClient;
let visibleRows = 0;

describe("SD-176 Neon runtime-role isolation", () => {
  beforeAll(async () => {
    if (!DATABASE_URL) throw new Error("DATABASE_URL is required; use npm run test:integration so the single-Production-branch preflight runs first.");
    pool = new Pool({ connectionString: DATABASE_URL, max: 1, connectionTimeoutMillis: 15000 });
    client = await pool.connect();
    await client.query("BEGIN READ ONLY");
    const result = await client.query(
      "SELECT scenario_code FROM public.p17b_logistics_simulation_scenarios WHERE scenario_code = $1",
      ["SD-176-ALL-MODULES"],
    );
    visibleRows = result.rowCount ?? 0;
  }, 20000);

  afterAll(async () => {
    if (client) {
      try { await client.query("ROLLBACK"); } finally { client.release(); }
    }
    if (pool) await pool.end();
  });

  it("keeps the SD-176 catalog hidden from a context-free app_runtime_secure session", () => {
    // The integration runner authenticates only as app_runtime_secure. No synthetic
    // user context is fabricated here, and this test must never bypass RLS.
    expect(visibleRows).toBe(0);
  });
});
