import { afterAll, beforeAll, describe, expect, it } from "vitest";
import pg from "pg";

const url = process.env.LOCAL_TEST_DATABASE_URL || "";
const pool = new pg.Pool({ connectionString: url, max: 2, connectionTimeoutMillis: 5000 });

describe("P0 disposable PostgreSQL runtime isolation", () => {
  beforeAll(async () => {
    expect(process.env.NODE_ENV).toBe("test");
    expect(process.env.CI).toBe("true");
    const parsed = new URL(url);
    expect(parsed.hostname).toBe("127.0.0.1");
    expect(parsed.port).toBe("5432");
    expect(parsed.pathname).toBe("/pke_ci_test");
    expect(decodeURIComponent(parsed.username)).toBe("pke_ci_runtime");
  });

  afterAll(async () => { await pool.end(); });

  it("connects as a least-privilege role with forced RLS and proves transaction-local isolation", async () => {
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

      const userId = "10000000-0000-4000-8000-000000000001";
      const otherId = "20000000-0000-4000-8000-000000000002";
      await client.query("SELECT set_config('app.current_user_id', $1, true)", [userId]);
      await client.query("INSERT INTO public.pke_ci_rls_probe(owner_id, payload) VALUES ($1, $2)", [userId, "mine"]);
      await client.query("SELECT set_config('app.current_user_id', $1, true)", [otherId]);
      await client.query("INSERT INTO public.pke_ci_rls_probe(owner_id, payload) VALUES ($1, $2)", [otherId, "other"]);
      await client.query("SELECT set_config('app.current_user_id', $1, true)", [userId]);
      const visible = await client.query("SELECT owner_id::text, payload FROM public.pke_ci_rls_probe");
      expect(visible.rows).toEqual([{ owner_id: userId, payload: "mine" }]);

      await expect(client.query(
        "INSERT INTO public.pke_ci_rls_probe(owner_id, payload) VALUES ($1, $2)", [otherId, "denied"]
      )).rejects.toMatchObject({ code: "42501" });
    } finally {
      await client.query("ROLLBACK").catch(() => {});
      client.release();
    }
  });
});
