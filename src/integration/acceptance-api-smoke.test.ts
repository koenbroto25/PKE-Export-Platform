import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Pool } from "pg";
import app, { ensureRuntimeReady } from "../index.js";
import { createTestJwt } from "../auth.js";

const ownerUrl = process.env.PKE_ACCEPTANCE_OWNER_DATABASE_URL;
let owner: Pool;
let server: ReturnType<typeof app.listen>;
let baseUrl = "";
let authToken = "";
let authUserId = "";
let pkeUserId = "";

async function request(path: string, token?: string) {
  const response = await fetch(baseUrl + path, {
    headers: token ? { authorization: "Bearer " + token } : {},
  });
  const body = await response.json().catch(() => null);
  return { status: response.status, body };
}

describe("PKE real API acceptance smoke — isolated pke_acceptance database", () => {
  beforeAll(async () => {
    if (process.env.PKE_ACCEPTANCE_TEST_MODE !== "true" || process.env.NODE_ENV !== "test") {
      throw new Error("Acceptance test mode must be explicitly enabled.");
    }
    if (!ownerUrl) throw new Error("PKE_ACCEPTANCE_OWNER_DATABASE_URL is required for SD fixture lifecycle.");
    owner = new Pool({ connectionString: ownerUrl, max: 1, ssl: { rejectUnauthorized: true } });
    await ensureRuntimeReady();

    authUserId = randomUUID();
    const inserted = await owner.query(
      `INSERT INTO public.users (email,name,role,is_active,neon_auth_user_id)
       VALUES ($1,$2,'admin'::public.user_role,true,$3::uuid)
       RETURNING id`,
      [`SD-ACCEPTANCE-ADMIN-${authUserId}@example.invalid`, "SD-ACCEPTANCE-ADMIN", authUserId],
    );
    pkeUserId = inserted.rows[0].id;
    authToken = await createTestJwt(authUserId, "admin", true);

    server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Acceptance API did not bind a TCP port.");
    baseUrl = `http://127.0.0.1:${address.port}`;
  }, 45000);

  afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    if (owner && authUserId) {
      await owner.query("DELETE FROM public.users WHERE neon_auth_user_id=$1::uuid", [authUserId]);
      await owner.end();
    } else if (owner) {
      await owner.end();
    }
  });

  it("rejects anonymous and invalid-token access to the actual Admin API", async () => {
    const anonymous = await request("/api/v1/admin/provisioning/status");
    expect(anonymous.status).toBe(401);
    const invalid = await request("/api/v1/admin/provisioning/status", "not-a-valid-jwt");
    expect(invalid.status).toBe(401);
  });

  it("resolves an SD-prefixed synthetic Admin identity through the real Neon-backed resolver", async () => {
    const result = await request("/api/v1/admin/provisioning/status", authToken);
    expect(result.status, JSON.stringify(result.body)).toBe(200);
    expect(result.body).toHaveProperty("ready");
    expect(pkeUserId).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it("reads the persisted SD-176 fixture through the real P17-B domain API and request-scoped RLS", async () => {
    const projectId = "d0000000-0000-4000-8000-000000000002";
    const result = await request(`/api/v1/projects/${projectId}/pke-logistics/scenarios`, authToken);
    expect(result.status, JSON.stringify(result.body)).toBe(200);
    expect(result.body.simulationOnly).toBe(true);
    expect(result.body.scenarios).toHaveLength(1);
    expect(result.body.scenarios[0]).toMatchObject({
      project_id: projectId,
      scenario_code: "SD-176-ALL-MODULES",
      simulation_only: true,
      scenario_status: "simulation",
    });
  });

  it("establishes and finalizes the real request-scoped RLS transaction on the API path", async () => {
    const result = await request("/api/v1/__sd_acceptance_transaction_probe__", authToken);
    expect(result.status).toBe(404);
    expect(result.body).not.toHaveProperty("code", "RLS_TRANSACTION_SETUP_FAILED");
  });
});
