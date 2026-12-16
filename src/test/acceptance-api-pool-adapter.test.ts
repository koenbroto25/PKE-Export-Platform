import { describe, expect, it } from "vitest";
import { AcceptanceApiPoolAdapter } from "./acceptance-api-pool-adapter";

function fakeClient() {
  const statements: string[] = [];
  return { statements, query: async (sql: string) => { statements.push(sql.trim()); return { rows: [] }; } };
}

describe("AcceptanceApiPoolAdapter", () => {
  it("allows authentication reads before request transaction", async () => {
    const client = fakeClient();
    await new AcceptanceApiPoolAdapter(client).query("SELECT id FROM public.users WHERE id = $1", ["id"]);
    expect(client.statements).toHaveLength(1);
  });
  it("rejects writes outside a request transaction", async () => {
    const pool = new AcceptanceApiPoolAdapter(fakeClient());
    await expect(pool.query("INSERT INTO public.users(id) VALUES ($1)", ["id"])).rejects.toThrow(/write outside the request transaction/);
  });
  it("pins request and pool queries to the same transaction", async () => {
    const client = fakeClient(), pool = new AcceptanceApiPoolAdapter(client);
    const request = await pool.connect();
    await request.query("BEGIN");
    await request.query("SELECT set_config('app.current_user_id', $1, true)", ["user"]);
    await pool.query("INSERT INTO public.projects(id) VALUES ($1)", ["project"]);
    await request.query("ROLLBACK");
    request.release();
    pool.assertClean();
    expect(client.statements).toEqual(["BEGIN", "SELECT set_config('app.current_user_id', $1, true)", "INSERT INTO public.projects(id) VALUES ($1)", "ROLLBACK"]);
  });
  it("rejects concurrent borrowed clients", async () => {
    const pool = new AcceptanceApiPoolAdapter(fakeClient()), first = await pool.connect();
    await expect(pool.connect()).rejects.toThrow(/one borrowed client/);
    await first.query("BEGIN"); await first.query("ROLLBACK"); first.release(); pool.assertClean();
  });
  it("fails cleanup when a borrowed client is released with an open transaction", async () => {
    const pool = new AcceptanceApiPoolAdapter(fakeClient()), client = await pool.connect();
    await client.query("BEGIN"); client.release();
    expect(() => pool.assertClean()).toThrow(/poisoned/);
    await expect(pool.query("SELECT 1")).rejects.toThrow(/poisoned/);
    expect(pool.unclosedTransactionCount).toBe(1);
  });
  it("rejects commands on a released request client", async () => {
    const pool = new AcceptanceApiPoolAdapter(fakeClient()), client = await pool.connect();
    client.release();
    await expect(client.query("SELECT 1")).rejects.toThrow(/already been released/);
  });
});
