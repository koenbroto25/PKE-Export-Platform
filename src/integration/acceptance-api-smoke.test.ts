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
let pmAuthUserId = "";
let pmPkeUserId = "";
let pmToken = "";
let buyerId = "";
let appointmentId = "";
let projectId = "";
let idempotencyKey = "";

async function request(path: string, token?: string, options: { method?: string; body?: unknown } = {}) {
  const response = await fetch(baseUrl + path, {
    method: options.method ?? "GET",
    headers: {
      ...(token ? { authorization: "Bearer " + token } : {}),
      ...(options.body !== undefined ? { "content-type": "application/json" } : {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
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

    pmAuthUserId = randomUUID();
    const pmInserted = await owner.query(
      `INSERT INTO public.users (email,name,role,is_active,neon_auth_user_id)
       VALUES ($1,$2,'pm'::public.user_role,true,$3::uuid) RETURNING id`,
      [`SD-ACCEPTANCE-PM-${pmAuthUserId}@example.invalid`, "SD-ACCEPTANCE-PM", pmAuthUserId],
    );
    pmPkeUserId = pmInserted.rows[0].id;
    pmToken = await createTestJwt(pmAuthUserId, "pm", false);
    const buyer = await owner.query(
      `INSERT INTO public.buyers (name,code,is_active)
       VALUES ($1,$2,true) RETURNING id`,
      ["SD-ACCEPTANCE-BUYER", `SD-ACC-${randomUUID().slice(0,8)}`],
    );
    buyerId = buyer.rows[0].id;
    idempotencyKey = randomUUID();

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
    if (owner) {
      if (!projectId && buyerId && pmPkeUserId) {
        const discovered = await owner.query(
          `SELECT p.id FROM public.projects p
             JOIN public.project_commercial_basis cb ON cb.project_id=p.id
            WHERE p.name='SD-ACCEPTANCE-PM-PROJECT' AND cb.buyer_id=$1::uuid AND cb.recorded_by=$2::uuid
            ORDER BY p.created_at DESC LIMIT 1`, [buyerId, pmPkeUserId],
        );
        projectId = discovered.rows[0]?.id ?? "";
      }
      if (projectId) {
        await owner.query("DELETE FROM public.audit_events WHERE project_id=$1::uuid OR target_id=$1::uuid", [projectId]);
        await owner.query("DELETE FROM public.project_pm_ownership_events WHERE project_id=$1::uuid", [projectId]);
        await owner.query("DELETE FROM public.project_pm_ownership WHERE project_id=$1::uuid", [projectId]);
        await owner.query("DELETE FROM public.project_commercial_basis WHERE project_id=$1::uuid", [projectId]);
        await owner.query("DELETE FROM public.pm_project_create_idempotency WHERE project_id=$1::uuid", [projectId]);
        await owner.query("DELETE FROM public.project_role_assignments WHERE project_id=$1::uuid", [projectId]);
        await owner.query("DELETE FROM public.project_members WHERE project_id=$1::uuid", [projectId]);
        await owner.query("DELETE FROM public.project_role_permissions WHERE project_id=$1::uuid", [projectId]);
        await owner.query("DELETE FROM public.project_roles WHERE project_id=$1::uuid", [projectId]);
        await owner.query("DELETE FROM public.project_operating_profiles WHERE project_id=$1::uuid", [projectId]);
        await owner.query("DELETE FROM public.contract_programs WHERE project_id=$1::uuid", [projectId]);
        await owner.query("DELETE FROM public.contracts WHERE project_id=$1::uuid", [projectId]);
        await owner.query("DELETE FROM public.projects WHERE id=$1::uuid", [projectId]);
      }
      if (appointmentId) await owner.query("DELETE FROM public.audit_events WHERE target_id=$1::uuid", [appointmentId]);
      if (pmPkeUserId) {
        await owner.query("DELETE FROM public.pm_appointment_events WHERE user_id=$1::uuid", [pmPkeUserId]);
        await owner.query("DELETE FROM public.pm_appointments WHERE user_id=$1::uuid", [pmPkeUserId]);
      }
      if (buyerId) await owner.query("DELETE FROM public.buyers WHERE id=$1::uuid", [buyerId]);
      if (pmAuthUserId) await owner.query("DELETE FROM public.users WHERE neon_auth_user_id=$1::uuid", [pmAuthUserId]);
      if (authUserId) await owner.query("DELETE FROM public.users WHERE neon_auth_user_id=$1::uuid", [authUserId]);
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

  it("blocks PM project creation before the global appointment and blocks PM access to Admin governance", async () => {
    const unauthorized = await request("/api/v1/admin/pm-appointments", pmToken, {
      method: "POST", body: { userId: pmPkeUserId, reason: "SD unauthorized appointment" },
    });
    expect(unauthorized.status).toBe(403);
    const denied = await request("/api/v1/pm/projects", pmToken, { method: "POST", body: {
      idempotencyKey: randomUUID(), name: "SD-PRE-APPOINTMENT-BLOCKED", buyerId,
      basisType: "buyer_agreement", basisReference: "SD-AGREEMENT-BLOCKED",
      settlementUnit: "MT", targetQuantity: 10,
    } });
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe("PM_APPOINTMENT_REQUIRED");
  });

  it("appoints an Auth-linked SD PM through the real Admin governance API", async () => {
    const result = await request("/api/v1/admin/pm-appointments", authToken, {
      method: "POST", body: { userId: pmPkeUserId, reason: "SD acceptance PM appointment" },
    });
    expect(result.status, JSON.stringify(result.body)).toBe(201);
    expect(result.body.appointment).toMatchObject({ user_id: pmPkeUserId, status: "active" });
    appointmentId = result.body.appointment.id;
    const ownStatus = await request("/api/v1/pm/appointment/me", pmToken);
    expect(ownStatus.status).toBe(200);
    expect(ownStatus.body.canCreateProject).toBe(true);
    const buyers = await request("/api/v1/pm/buyers", pmToken);
    expect(buyers.status).toBe(200);
    expect(buyers.body.buyers).toContainEqual(expect.objectContaining({ id: buyerId, code: expect.stringMatching(/^SD-ACC-/) }));
  });

  it("creates the SD Project atomically from Buyer commercial basis and assigns PM ownership", async () => {
    const payload = {
      idempotencyKey, name: "SD-ACCEPTANCE-PM-PROJECT", description: "SD-only PM acceptance lifecycle",
      buyerId, basisType: "buyer_agreement", basisReference: "SD-AGREEMENT-001",
      settlementUnit: "MT", targetQuantity: 125, exportCountryCode: "MY",
      commercialTerms: { namespace: "SD-", scenario: "acceptance" },
    };
    const result = await request("/api/v1/pm/projects", pmToken, { method: "POST", body: payload });
    expect(result.status, JSON.stringify(result.body)).toBe(201);
    projectId = result.body.project.id;
    expect(result.body.project).toMatchObject({ name: "SD-ACCEPTANCE-PM-PROJECT", status: "draft", settlement_unit: "MT", target_quantity: 125 });
    expect(result.body.contractProgram).toMatchObject({ project_id: projectId, buyer_id: buyerId, target_quantity: "125" });
    expect(result.body.pmOwnership).toMatchObject({ pmUserId: pmPkeUserId });
    const persisted = await owner.query(
      `SELECT p.id,p.contract_program_id,cp.id AS program_id,cb.buyer_id,o.pm_user_id,
              (SELECT count(*)::int FROM public.project_role_assignments a JOIN public.project_roles r ON r.id=a.project_role_id WHERE a.project_id=p.id AND r.role_code='pm' AND a.is_active=true AND a.revoked_at IS NULL) AS active_pm_assignments,
              (SELECT count(*)::int FROM public.project_members m WHERE m.project_id=p.id AND m.user_id=$2::uuid AND m.is_active=true) AS active_pm_memberships,
              (SELECT count(*)::int FROM public.project_role_permissions rp JOIN public.project_roles r ON r.id=rp.project_role_id AND r.project_id=rp.project_id WHERE rp.project_id=p.id AND r.role_code='pm') AS pm_permissions
         FROM public.projects p JOIN public.contract_programs cp ON cp.project_id=p.id AND cp.id=p.contract_program_id
         JOIN public.project_commercial_basis cb ON cb.project_id=p.id
         JOIN public.project_pm_ownership o ON o.project_id=p.id WHERE p.id=$1::uuid`, [projectId],
    );
    expect(persisted.rowCount).toBe(1);
    expect(persisted.rows[0]).toMatchObject({ buyer_id: buyerId, pm_user_id: pmPkeUserId, active_pm_assignments: 1, active_pm_memberships: 1 });
    expect(persisted.rows[0].pm_permissions).toBeGreaterThan(40);
    const portfolio = await request("/api/v1/pm/portfolio", pmToken);
    expect(portfolio.status).toBe(200);
    expect(portfolio.body.projects).toContainEqual(expect.objectContaining({ project_id: projectId, pm_user_id: pmPkeUserId }));
  });

  it("replays the same PM project idempotently without creating a duplicate", async () => {
    const result = await request("/api/v1/pm/projects", pmToken, { method: "POST", body: {
      idempotencyKey, name: "SD-ACCEPTANCE-PM-PROJECT", description: "SD-only PM acceptance lifecycle",
      buyerId, basisType: "buyer_agreement", basisReference: "SD-AGREEMENT-001",
      settlementUnit: "MT", targetQuantity: 125, exportCountryCode: "MY",
      commercialTerms: { namespace: "SD-", scenario: "acceptance" },
    } });
    expect(result.status, JSON.stringify(result.body)).toBe(201);
    expect(result.body.idempotentReplay).toBe(true);
    expect(result.body.project.id).toBe(projectId);
    const count = await owner.query("SELECT count(*)::int AS n FROM public.projects WHERE id=$1::uuid", [projectId]);
    expect(count.rows[0].n).toBe(1);
  });

  it("suspends and reactivates PM with ownership-guarded assignment restoration", async () => {
    const suspended = await request(`/api/v1/admin/pm-appointments/${appointmentId}`, authToken, {
      method: "PATCH", body: { status: "suspended", reason: "SD acceptance suspension" },
    });
    expect(suspended.status, JSON.stringify(suspended.body)).toBe(200);
    expect(suspended.body.appointment.status).toBe("suspended");
    const blocked = await request("/api/v1/pm/appointment/me", pmToken);
    expect(blocked.body.canCreateProject).toBe(false);
    const blockedCreate = await request("/api/v1/pm/projects", pmToken, { method: "POST", body: {
      idempotencyKey: randomUUID(), name: "SD-SUSPENDED-PM-BLOCKED", buyerId,
      basisType: "buyer_agreement", basisReference: "SD-SUSPENDED-AGREEMENT",
      settlementUnit: "MT", targetQuantity: 10,
    } });
    expect(blockedCreate.status).toBe(403);
    expect(blockedCreate.body.code).toBe("PM_APPOINTMENT_REQUIRED");
    const reactivated = await request(`/api/v1/admin/pm-appointments/${appointmentId}`, authToken, {
      method: "PATCH", body: { status: "active", reason: "SD acceptance reactivation" },
    });
    expect(reactivated.status, JSON.stringify(reactivated.body)).toBe(200);
    expect(reactivated.body.appointment.status).toBe("active");
    const restored = await owner.query(
      `SELECT count(*)::int AS n FROM public.project_role_assignments a
        JOIN public.project_roles r ON r.id=a.project_role_id AND r.role_code='pm'
       WHERE a.project_id=$1::uuid AND a.user_id=$2::uuid AND a.is_active=true AND a.revoked_at IS NULL`,
      [projectId, pmPkeUserId],
    );
    expect(restored.rows[0].n).toBe(1);
    const portfolio = await request("/api/v1/pm/portfolio", pmToken);
    expect(portfolio.status).toBe(200);
    expect(portfolio.body.projects).toContainEqual(expect.objectContaining({ project_id: projectId }));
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
