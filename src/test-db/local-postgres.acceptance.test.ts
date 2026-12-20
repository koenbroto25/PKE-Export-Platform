import { afterAll, beforeAll, describe, expect, it } from "vitest";
import pg from "pg";

// Keep the application import in isolated test mode with non-routable HTTPS placeholders.
process.env.VERCEL = process.env.VERCEL || "1";
process.env.NODE_ENV = "test";
process.env.NEON_AUTH_BASE_URL = "https://pke-ci.invalid";
process.env.NEON_AUTH_JWKS_URL = "https://pke-ci.invalid/.well-known/jwks.json";

const url = process.env.LOCAL_TEST_DATABASE_URL || "";
const pool = new pg.Pool({ connectionString: url, max: 4, connectionTimeoutMillis: 5000 });
const actorId = "10000000-0000-4000-8000-000000000001";
const authSubject = "30000000-0000-4000-8000-000000000003";
const otherId = "20000000-0000-4000-8000-000000000002";
const { app, configureAcceptanceDependencies } = await import("../index");
const { createTestJwt } = await import("../auth");
const { MockStorageAdapter } = await import("../test/mock-storage-adapter");
let server: ReturnType<typeof app.listen> | undefined;
let baseUrl = "";
let token = "";

describe("P0 disposable PostgreSQL and real HTTP/RLS acceptance", () => {
  beforeAll(async () => {
    expect(process.env.NODE_ENV).toBe("test");
    expect(process.env.CI).toBe("true");
    const parsed = new URL(url);
    expect(parsed.hostname).toBe("127.0.0.1");
    expect(parsed.port).toBe("5432");
    expect(parsed.pathname).toBe("/pke_ci_test");
    expect(decodeURIComponent(parsed.username)).toBe("app_runtime_secure");

    configureAcceptanceDependencies({ pool, storage: new MockStorageAdapter() });
    token = await createTestJwt(authSubject);

    // These routes exist only inside this disposable test process. They are registered
    // after the production /api/v1 authentication and transaction middleware, so requests
    // traverse the exact Express middleware and real pg.Pool client used by the application.
    app.get("/api/v1/__p0_acceptance/rls-context", async (req: any, res) => {
      try {
        const result = await req.db.query(`
          SELECT current_user AS db_role,
                 current_setting('app.current_user_id', true) AS actor_id,
                 current_setting('app.current_role', true) AS actor_role,
                 (SELECT count(*)::integer FROM public.pke_ci_rls_probe) AS visible_rows
        `);
        return res.json(result.rows[0]);
      } catch {
        return res.status(500).json({ error: "HTTP database-context probe failed" });
      }
    });
    app.post("/api/v1/__p0_acceptance/commit", async (req: any, res) => {
      try {
        const payload = String(req.body?.payload ?? "");
        if (!payload.startsWith("http-commit-")) return res.status(400).json({ error: "Invalid test payload" });
        await req.db.query(
          "INSERT INTO public.pke_ci_rls_probe(owner_id,payload) VALUES ($1::uuid,$2)",
          [actorId, payload],
        );
        return res.status(201).json({ committed: true });
      } catch {
        return res.status(500).json({ error: "HTTP transaction insert failed" });
      }
    });
    app.post("/api/v1/__p0_acceptance/verify-payload", async (req: any, res) => {
      try {
        const payload = String(req.body?.payload ?? "");
        const result = await req.db.query(
          "SELECT EXISTS(SELECT 1 FROM public.pke_ci_rls_probe WHERE owner_id=$1::uuid AND payload=$2) AS found",
          [actorId, payload],
        );
        return res.json({ found: result.rows[0].found === true });
      } catch {
        return res.status(500).json({ error: "HTTP payload verification failed" });
      }
    });
    app.post("/api/v1/__p0_acceptance/rollback", async (req: any, res) => {
      try {
        const payload = String(req.body?.payload ?? "");
        if (!payload.startsWith("http-rollback-")) return res.status(400).json({ error: "Invalid test payload" });
        await req.db.query(
          "INSERT INTO public.pke_ci_rls_probe(owner_id,payload) VALUES ($1::uuid,$2)",
          [actorId, payload],
        );
        return res.status(422).json({ rolledBack: true });
      } catch {
        return res.status(500).json({ error: "HTTP rollback insert failed" });
      }
    });

    server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve, reject) => {
      server!.once("listening", resolve);
      server!.once("error", reject);
    });
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Acceptance API server did not bind to loopback.");
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    if (server?.listening) {
      await new Promise<void>((resolve, reject) => server!.close((error) => error ? reject(error) : resolve()));
    }
    await pool.end();
  });

  async function request(path: string, method = "GET", body?: Record<string, unknown>) {
    return fetch(baseUrl + path, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body ? { "content-type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  }

  it("connects as a least-privilege runtime role and proves forced database RLS", async () => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const { rows: roleRows } = await client.query(
        "SELECT rolsuper, rolbypassrls, rolcreatedb, rolcreaterole FROM pg_roles WHERE rolname = current_user"
      );
      expect(roleRows).toHaveLength(1);
      expect(roleRows[0]).toMatchObject({
        rolsuper: false, rolbypassrls: false, rolcreatedb: false, rolcreaterole: false,
      });
      const { rows: catalogRows } = await client.query(
        "SELECT relrowsecurity, relforcerowsecurity FROM pg_class WHERE oid = 'public.pke_ci_rls_probe'::regclass"
      );
      expect(catalogRows).toEqual([{ relrowsecurity: true, relforcerowsecurity: true }]);

      await client.query("SELECT set_config('app.current_user_id', $1, true)", [actorId]);
      const visible = await client.query(
        "SELECT owner_id::text, payload FROM public.pke_ci_rls_probe ORDER BY payload"
      );
      expect(visible.rows).toEqual([{ owner_id: actorId, payload: "visible" }]);
      await expect(client.query(
        "INSERT INTO public.pke_ci_rls_probe(owner_id, payload) VALUES ($1, $2)", [otherId, "denied"]
      )).rejects.toMatchObject({ code: "42501" });
    } finally {
      await client.query("ROLLBACK").catch(() => {});
      client.release();
    }
  });

  it("authenticates a signed test identity through the real /api/v1 middleware transaction", async () => {
    const anonymous = await fetch(baseUrl + "/api/v1/__p0_acceptance/rls-context");
    expect(anonymous.status).toBe(401);

    const response = await request("/api/v1/__p0_acceptance/rls-context");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      db_role: "app_runtime_secure",
      actor_id: actorId,
      actor_role: "admin",
      visible_rows: 1,
    });
  });

  it("commits a successful HTTP request and rolls back a rejected HTTP request", async () => {
    const committed = `http-commit-${Date.now()}`;
    const commitResponse = await request("/api/v1/__p0_acceptance/commit", "POST", { payload: committed });
    expect(commitResponse.status).toBe(201);

    const verifyCommitted = await request("/api/v1/__p0_acceptance/verify-payload", "POST", { payload: committed });
    expect(verifyCommitted.status).toBe(200);
    expect(await verifyCommitted.json()).toMatchObject({ found: true });

    const rolledBack = `http-rollback-${Date.now()}`;
    const rollbackResponse = await request("/api/v1/__p0_acceptance/rollback", "POST", { payload: rolledBack });
    expect(rollbackResponse.status).toBe(422);
    const verifyRolledBack = await request("/api/v1/__p0_acceptance/verify-payload", "POST", { payload: rolledBack });
    expect(verifyRolledBack.status).toBe(200);
    expect(await verifyRolledBack.json()).toMatchObject({ found: false });
  });
});
