import crypto, { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Pool } from "pg";
import app, { ensureRuntimeReady } from "../index.js";
import { createTestJwt } from "../auth.js";
import { CANONICAL_ROLE_TEMPLATES } from "../role-catalogue.ts";

const ownerUrl = process.env.PKE_ACCEPTANCE_OWNER_DATABASE_URL;
let owner: Pool;
let server: ReturnType<typeof app.listen>;
let baseUrl = "";
let authToken = "";
let authUserId = "";
let pkeUserId = "";
let pmAuthUserId = "";
let pmEmail = "";
let pmPkeUserId = "";
let pmToken = "";
let buyerId = "";
let appointmentId = "";
let projectId = "";
let idempotencyKey = "";
const webhookKid = "sd-acceptance-webhook-key";
const acceptanceProjectName = "SD-ACCEPTANCE-PM-PROJECT-" + randomUUID().slice(0, 8).toUpperCase();
const { publicKey: webhookPublicKey, privateKey: webhookPrivateKey } = crypto.generateKeyPairSync("ed25519");
const webhookJwk = { ...(webhookPublicKey.export({ format: "jwk" }) as Record<string, unknown>), kid: webhookKid, alg: "EdDSA", use: "sig" };

function signedWebhook(payload: Record<string, unknown>) {
  const rawBody = JSON.stringify(payload);
  const timestamp = String(Date.now());
  const protectedHeader = Buffer.from(JSON.stringify({ alg: "EdDSA", typ: "JWS", kid: webhookKid })).toString("base64url");
  const payloadB64 = Buffer.from(rawBody, "utf8").toString("base64url");
  const signaturePayloadB64 = Buffer.from(`${timestamp}.${payloadB64}`, "utf8").toString("base64url");
  const signingInput = `${protectedHeader}.${signaturePayloadB64}`;
  const signature = crypto.sign(null, Buffer.from(signingInput), webhookPrivateKey).toString("base64url");
  return {
    rawBody,
    headers: {
      "x-neon-signature": `${protectedHeader}..${signature}`,
      "x-neon-signature-kid": webhookKid,
      "x-neon-timestamp": timestamp,
      "x-neon-event-type": String(payload.event_type),
      "x-neon-event-id": String(payload.event_id),
    },
  };
}

async function request(path: string, token?: string, options: { method?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  const response = await fetch(baseUrl + path, {
    method: options.method ?? "GET",
    headers: {
      ...(token ? { authorization: "Bearer " + token } : {}),
      ...(options.body !== undefined ? { "content-type": "application/json" } : {}),
      ...(options.headers ?? {}),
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
    pmEmail = `sd-acceptance-pm-${pmAuthUserId}@example.invalid`;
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
    if (owner) await owner.end();
    // The acceptance database preserves append-only audit_events, including their
    // FK-linked SD actors and Projects. Keep each run's SD fixtures as auditable
    // history instead of attempting prohibited DELETE operations. Every run uses
    // unique identity IDs, Buyer codes, Project names and idempotency keys.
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
    expect(result.body).toMatchObject({ ready: true });
    expect(pkeUserId).toMatch(/^[0-9a-f-]{36}$/i);
  });

  it("provisions an SD PM, verifies a signed Auth webhook, and activates the linked identity", async () => {
    const provisioned = await request("/api/v1/admin/pm-candidates/provision", authToken, {
      method: "POST", body: { email: pmEmail, name: "SD-ACCEPTANCE-PM", reason: "SD acceptance user provisioning" },
    });
    expect(provisioned.status, JSON.stringify(provisioned.body)).toBe(201);
    pmPkeUserId = provisioned.body.user.user_id;
    expect(provisioned.body.user).toMatchObject({ email: pmEmail, role: "pm", is_active: false, neon_auth_user_id: null, provisioning_state: "pending_auth" });

    const payload = {
      event_id: randomUUID(), event_type: "user.created", timestamp: new Date().toISOString(),
      user: { id: pmAuthUserId, email: pmEmail, name: "SD-ACCEPTANCE-PM" },
    };
    const signed = signedWebhook(payload);
    const forged = { ...signed.headers, "x-neon-signature": signed.headers["x-neon-signature"].replace(/.$/, "A") };
    const rejectedSignature = await request("/api/v1/webhooks/neon-auth", undefined, {
      method: "POST", body: payload, headers: forged,
    });
    expect(rejectedSignature.status).toBe(401);
    const rejectedHeader = await request("/api/v1/webhooks/neon-auth", undefined, {
      method: "POST", body: payload, headers: { ...signed.headers, "x-neon-event-type": "user.before_create" },
    });
    expect(rejectedHeader.status).toBe(401);
    const nativeFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url === "https://acceptance.invalid/.well-known/jwks.json") {
        return new Response(JSON.stringify({ keys: [webhookJwk] }), { status: 200, headers: { "content-type": "application/json" } });
      }
      return nativeFetch(input, init);
    }) as typeof fetch;
    let linked;
    try {
      linked = await request("/api/v1/webhooks/neon-auth", undefined, {
        method: "POST", body: payload, headers: signed.headers,
      });
      expect(linked.status, JSON.stringify(linked.body)).toBe(200);
      expect(linked.body).toMatchObject({ ok: true, linkState: "linked" });
      const replay = await request("/api/v1/webhooks/neon-auth", undefined, {
        method: "POST", body: payload, headers: signed.headers,
      });
      expect(replay.status, JSON.stringify(replay.body)).toBe(200);
      expect(replay.body).toMatchObject({ ok: true, linkState: "already_linked" });
    } finally {
      globalThis.fetch = nativeFetch;
    }

    const linkedUser = await owner.query("SELECT is_active,neon_auth_user_id,password_hash FROM public.users WHERE id=$1::uuid", [pmPkeUserId]);
    expect(linkedUser.rows[0]).toMatchObject({ is_active: false, neon_auth_user_id: pmAuthUserId, password_hash: null });
    const activated = await request(`/api/v1/admin/users/${pmPkeUserId}/status`, authToken, {
      method: "PATCH", body: { isActive: true, reason: "SD acceptance verified identity activation" },
    });
    expect(activated.status, JSON.stringify(activated.body)).toBe(200);
    expect(activated.body.user).toMatchObject({ user_id: pmPkeUserId, is_active: true, neon_auth_user_id: pmAuthUserId });
    pmToken = await createTestJwt(pmAuthUserId, "pm", false);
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
      idempotencyKey, name: acceptanceProjectName, description: "SD-only PM acceptance lifecycle",
      buyerId, basisType: "buyer_agreement", basisReference: "SD-AGREEMENT-001",
      settlementUnit: "MT", targetQuantity: 125,
      commercialTerms: { namespace: "SD-", scenario: "acceptance" },
    };
    const result = await request("/api/v1/pm/projects", pmToken, { method: "POST", body: payload });
    expect(result.status, JSON.stringify(result.body)).toBe(201);
    projectId = result.body.project.id;
    expect(result.body.project).toMatchObject({ name: acceptanceProjectName, status: "draft", settlement_unit: "MT", target_quantity: 125 });
    expect(result.body.contractProgram).toMatchObject({ project_id: projectId, buyer_id: buyerId, target_quantity: 125 });
    expect(result.body.pmOwnership).toMatchObject({ pmUserId: pmPkeUserId });
    const persisted = await owner.query(
      `SELECT p.id,p.contract_program_id,cp.id AS program_id,cb.buyer_id,o.pm_user_id,
              (SELECT count(*)::int FROM public.project_role_assignments a JOIN public.project_roles r ON r.id=a.project_role_id WHERE a.project_id=p.id AND r.role_code='pm' AND a.is_active=true AND a.revoked_at IS NULL) AS active_pm_assignments,
              (SELECT count(*)::int FROM public.project_members m WHERE m.project_id=p.id AND m.user_id=$2::uuid AND m.is_active=true) AS active_pm_memberships,
              (SELECT count(*)::int FROM public.project_role_permissions rp JOIN public.project_roles r ON r.id=rp.project_role_id AND r.project_id=rp.project_id WHERE rp.project_id=p.id AND r.role_code='pm') AS pm_permissions
         FROM public.projects p JOIN public.contract_programs cp ON cp.project_id=p.id AND cp.id=p.contract_program_id
         JOIN public.project_commercial_basis cb ON cb.project_id=p.id
         JOIN public.project_pm_ownership o ON o.project_id=p.id WHERE p.id=$1::uuid`, [projectId, pmPkeUserId],
    );
    expect(persisted.rowCount).toBe(1);
    expect(persisted.rows[0]).toMatchObject({ buyer_id: buyerId, pm_user_id: pmPkeUserId, active_pm_assignments: 1, active_pm_memberships: 1 });
    expect(persisted.rows[0].pm_permissions).toBeGreaterThan(40);
    const portfolio = await request("/api/v1/pm/portfolio", pmToken);
    expect(portfolio.status).toBe(200);
    expect(portfolio.body.projects).toContainEqual(expect.objectContaining({ project_id: projectId, pm_user_id: pmPkeUserId }));
  });

  it("creates a Project-scoped shipment with code-based idempotency through the real API and RLS", async () => {
    const shipmentCode = "SD-SHIP-" + randomUUID().slice(0, 8).toUpperCase();
    const payload = { shipmentCode, quantity: 125, unitCode: "MT", contractReference: "SD-ACCEPTANCE-CONTRACT" };
    const created = await request(`/api/v1/projects/${projectId}/shipments`, authToken, { method: "POST", body: payload });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    expect(created.body.idempotentReplay).toBe(false);
    expect(created.body.shipment).toMatchObject({
      project_id: projectId, shipment_code: shipmentCode, unit_code: "MT", status: "pending",
    });
    expect(Number(created.body.shipment.quantity)).toBe(125);
    const replay = await request(`/api/v1/projects/${projectId}/shipments`, authToken, { method: "POST", body: payload });
    expect(replay.status, JSON.stringify(replay.body)).toBe(200);
    expect(replay.body.idempotentReplay).toBe(true);
    expect(replay.body.shipment.id).toBe(created.body.shipment.id);
    const conflict = await request(`/api/v1/projects/${projectId}/shipments`, authToken, {
      method: "POST", body: { ...payload, quantity: 126 },
    });
    expect(conflict.status).toBe(409);
    expect(conflict.body.code).toBe("SHIPMENT_CODE_CONFLICT");
    const persisted = await owner.query(
      "SELECT count(*)::int AS n FROM public.shipments WHERE id=$1::uuid AND project_id=$2::uuid",
      [created.body.shipment.id, projectId],
    );
    expect(persisted.rows[0].n).toBe(1);
  });

  it("denies shipment writes without Project permission and across Project boundaries", async () => {
    const unassignedAuthUserId = randomUUID();
    await owner.query(
      `INSERT INTO public.users (email,name,role,is_active,neon_auth_user_id)
       VALUES ($1,$2,'viewer'::public.user_role,true,$3::uuid)`,
      [`SD-SHIP-NOACCESS-${unassignedAuthUserId}@example.invalid`, "SD-SHIP-NOACCESS", unassignedAuthUserId],
    );
    const unassignedToken = await createTestJwt(unassignedAuthUserId, "viewer", false);
    const unassignedCode = "SD-DENY-" + randomUUID().slice(0, 8).toUpperCase();
    const unassigned = await request(`/api/v1/projects/${projectId}/shipments`, unassignedToken, {
      method: "POST",
      body: { shipmentCode: unassignedCode, quantity: 10, unitCode: "MT" },
    });
    expect(unassigned.status, JSON.stringify(unassigned.body)).toBe(403);

    const foreignProjectId = randomUUID();
    const foreignCode = "SD-CROSS-" + randomUUID().slice(0, 8).toUpperCase();
    const crossProject = await request(`/api/v1/projects/${foreignProjectId}/shipments`, pmToken, {
      method: "POST",
      body: { shipmentCode: foreignCode, quantity: 10, unitCode: "MT" },
    });
    expect(crossProject.status, JSON.stringify(crossProject.body)).toBe(403);

    const persisted = await owner.query(
      "SELECT count(*)::int AS n FROM public.shipments WHERE shipment_code = ANY($1::text[])",
      [[unassignedCode, foreignCode]],
    );
    expect(persisted.rows[0].n).toBe(0);
  });

  it("creates a draft cost obligation and requires an independent Finance checker", async () => {
    await owner.query(
      `INSERT INTO public.currencies (code,name,is_functional,is_active)
       VALUES ('IDR','Indonesian Rupiah',false,true)
       ON CONFLICT (code) DO NOTHING`,
    );
    const financeRole = await owner.query(
      "SELECT id FROM public.project_roles WHERE project_id=$1::uuid AND role_code='finance' AND is_active=true",
      [projectId],
    );
    expect(financeRole.rowCount).toBe(1);
    const createFinanceActor = async (label: string) => {
      const authId = randomUUID();
      const user = await owner.query(
        `INSERT INTO public.users (email,name,role,is_active,neon_auth_user_id)
         VALUES ($1,$2,'viewer'::public.user_role,true,$3::uuid) RETURNING id`,
        [`sd-cost-${label}-${authId}@example.invalid`, `SD-COST-${label.toUpperCase()}`, authId],
      );
      const userId = user.rows[0].id as string;
      const member = await owner.query(
        `INSERT INTO public.project_members (project_id,user_id,project_role_id,is_active)
         VALUES ($1::uuid,$2::uuid,$3::uuid,true) RETURNING id`,
        [projectId, userId, financeRole.rows[0].id],
      );
      await owner.query(
        `INSERT INTO public.project_role_assignments
           (project_id,project_member_id,user_id,project_role_id,is_active,assigned_by)
         VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,true,$5::uuid)`,
        [projectId, member.rows[0].id, userId, financeRole.rows[0].id, pmPkeUserId],
      );
      return { userId, token: await createTestJwt(authId, "viewer", false) };
    };
    const maker = await createFinanceActor("maker");
    const checker = await createFinanceActor("checker");
    const created = await request("/api/v1/cost-obligations", maker.token, {
      method: "POST",
      body: {
        projectId,
        costCategory: "operational",
        costSubcategory: "acceptance-test",
        description: "Synthetic PKE acceptance cost obligation",
        basis: "Synthetic acceptance quotation",
        quantity: 10,
        unit: "MT",
        unitPrice: 100,
        currencyCode: "IDR",
        exchangeRate: 1,
        estimatedTotal: 1000,
        quotationRef: "SIM-COST-OBLIGATION-001",
      },
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const obligationId = created.body.costObligation?.id;
    expect(obligationId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(created.body.costObligation.approval_status).toBe("draft");
    expect(created.body.costObligation.created_by).toBe(maker.userId);

    const selfReview = await request(`/api/v1/cost-obligations/${obligationId}/review`, maker.token, {
      method: "PATCH",
      body: { approvalStatus: "approved", reviewNote: "Maker cannot approve own cost." },
    });
    expect(selfReview.status, JSON.stringify(selfReview.body)).toBe(403);
    expect(selfReview.body.code).toBe("MAKER_CHECKER_REQUIRED");

    const reviewed = await request(`/api/v1/cost-obligations/${obligationId}/review`, checker.token, {
      method: "PATCH",
      body: { approvalStatus: "approved", reviewNote: "Independent checker reviewed synthetic quotation." },
    });
    expect(reviewed.status, JSON.stringify(reviewed.body)).toBe(200);
    expect(reviewed.body.costObligation.approval_status).toBe("approved");
    expect(reviewed.body.makerChecker).toEqual({ makerUserId: maker.userId, checkerUserId: checker.userId });

    const persisted = await owner.query(
      "SELECT approval_status,created_by FROM public.cost_obligations WHERE id=$1::uuid AND project_id=$2::uuid",
      [obligationId, projectId],
    );
    expect(persisted.rows[0]).toMatchObject({ approval_status: "approved", created_by: maker.userId });
    const audit = await owner.query(
      "SELECT action,actor_user_id FROM public.audit_events WHERE target_type='cost_obligation' AND target_id=$1::uuid ORDER BY created_at",
      [obligationId],
    );
    expect(audit.rows.map((row:any) => row.action)).toEqual(["cost_obligation.created", "cost_obligation.approved"]);
    expect(String(audit.rows[1].actor_user_id)).toBe(checker.userId);
  });

  it("processes a queued Project report through the real API, private storage, and checksum read-back", async () => {
    const financeRole = await owner.query(
      "SELECT id FROM public.project_roles WHERE project_id=$1::uuid AND role_code='finance' AND is_active=true",
      [projectId],
    );
    expect(financeRole.rowCount).toBe(1);
    const financeAuthId = randomUUID();
    const financeUser = await owner.query(
      `INSERT INTO public.users (email,name,role,is_active,neon_auth_user_id)
       VALUES ($1,$2,'viewer'::public.user_role,true,$3::uuid) RETURNING id`,
      [`sd-acceptance-finance-${financeAuthId}@example.invalid`, "SD-ACCEPTANCE-FINANCE", financeAuthId],
    );
    const financeUserId = financeUser.rows[0].id as string;
    const financeMember = await owner.query(
      `INSERT INTO public.project_members (project_id,user_id,project_role_id,is_active)
       VALUES ($1::uuid,$2::uuid,$3::uuid,true) RETURNING id`,
      [projectId, financeUserId, financeRole.rows[0].id],
    );
    await owner.query(
      `INSERT INTO public.project_role_assignments
         (project_id,project_member_id,user_id,project_role_id,is_active,assigned_by)
       VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,true,$5::uuid)`,
      [projectId, financeMember.rows[0].id, financeUserId, financeRole.rows[0].id, pmPkeUserId],
    );
    const financeToken = await createTestJwt(financeAuthId, "viewer", false);
    const queued = await request("/api/v1/reports/generate", financeToken, {
      method: "POST",
      body: { templateId: "tpl-weekly-rab", projectId, cutoff: new Date().toISOString() },
    });
    expect(queued.status, JSON.stringify(queued.body)).toBe(201);
    const reportRunId = queued.body.reportRun?.id;
    expect(reportRunId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(queued.body.reportRun.status).toBe("queued");

    const processed = await request(`/api/v1/reports/runs/${reportRunId}/process`, financeToken, {
      method: "POST",
      body: { projectId },
    });
    expect(processed.status, JSON.stringify(processed.body)).toBe(200);
    expect(processed.body.reportRun).toMatchObject({
      id: reportRunId,
      status: "completed",
      fileReference: `acceptance/reports/${projectId}/${reportRunId}.csv`,
      idempotentReplay: false,
    });
    expect(processed.body.reportRun.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(processed.body.reportRun.size).toBeGreaterThan(0);

    const persisted = await owner.query(
      "SELECT status,file_reference,report_payload FROM public.report_runs WHERE id=$1::uuid AND project_id=$2::uuid",
      [reportRunId, projectId],
    );
    expect(persisted.rowCount).toBe(1);
    expect(persisted.rows[0].status).toBe("completed");
    expect(persisted.rows[0].file_reference).toBe(processed.body.reportRun.fileReference);
    expect(persisted.rows[0].report_payload).toMatchObject({
      format: "csv",
      mimeType: "text/csv",
      sha256: processed.body.reportRun.sha256,
    });

    const replay = await request(`/api/v1/reports/runs/${reportRunId}/process`, financeToken, {
      method: "POST",
      body: { projectId },
    });
    expect(replay.status, JSON.stringify(replay.body)).toBe(200);
    expect(replay.body.reportRun.idempotentReplay).toBe(true);

    const download = await request(`/api/v1/reports/runs/${reportRunId}/download?projectId=${encodeURIComponent(projectId)}`, financeToken);
    expect(download.status, JSON.stringify(download.body)).toBe(200);
    expect(download.body.downloadUrl).toMatch(/^https:\/\//);
    expect(download.body.expiresInSeconds).toBeGreaterThan(0);
  });

  it("creates a balanced draft journal and requires a separate Accounting Checker to post it", async () => {
    const accountantRole = await request(`/api/v1/projects/${projectId}/role-templates/accounting/activate`, pmToken, { method: "POST", body: {} });
    expect(accountantRole.status, JSON.stringify(accountantRole.body)).toBe(200);
    expect(accountantRole.body.permissionCodes).toContain("accounting.create");
    expect(accountantRole.body.permissionCodes).not.toContain("accounting.post");

    const checkerRole = await request(`/api/v1/projects/${projectId}/role-templates/accounting_checker/activate`, pmToken, { method: "POST", body: {} });
    expect(checkerRole.status, JSON.stringify(checkerRole.body)).toBe(200);
    expect(checkerRole.body.permissionCodes).toContain("accounting.post");
    expect(checkerRole.body.permissionCodes).not.toContain("accounting.create");

    const roleRows = await owner.query(
      "SELECT id,role_code FROM public.project_roles WHERE project_id=$1::uuid AND role_code IN ('accounting','accounting_checker') AND is_active=true",
      [projectId],
    );
    const accountantProjectRoleId = roleRows.rows.find((row:any) => row.role_code === "accounting")?.id;
    const checkerProjectRoleId = roleRows.rows.find((row:any) => row.role_code === "accounting_checker")?.id;
    expect(accountantProjectRoleId).toBeTruthy();
    expect(checkerProjectRoleId).toBeTruthy();

    const createActor = async (label: string, roleId: string) => {
      const authId = randomUUID();
      const user = await owner.query(
        `INSERT INTO public.users (email,name,role,is_active,neon_auth_user_id)
         VALUES ($1,$2,'viewer'::public.user_role,true,$3::uuid) RETURNING id`,
        [`sd-journal-${label}-${authId}@example.invalid`, `SD-JOURNAL-${label.toUpperCase()}`, authId],
      );
      const userId = user.rows[0].id as string;
      const member = await owner.query(
        `INSERT INTO public.project_members (project_id,user_id,project_role_id,is_active)
         VALUES ($1::uuid,$2::uuid,$3::uuid,true) RETURNING id`,
        [projectId, userId, roleId],
      );
      await owner.query(
        `INSERT INTO public.project_role_assignments
           (project_id,project_member_id,user_id,project_role_id,is_active,assigned_by)
         VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,true,$5::uuid)`,
        [projectId, member.rows[0].id, userId, roleId, pmPkeUserId],
      );
      return { userId, token: await createTestJwt(authId, "viewer", false) };
    };
    const maker = await createActor("maker", accountantProjectRoleId);
    const checker = await createActor("checker", checkerProjectRoleId);

    const accountSuffix = randomUUID().slice(0, 8).toUpperCase();
    const debitAccount = await owner.query(
      `INSERT INTO public.chart_of_accounts (code,name,account_type,is_active)
       VALUES ($1,$2,'asset',true) RETURNING id`,
      [`SD-JE-${accountSuffix}-DR`, "SD Acceptance Journal Debit"],
    );
    const creditAccount = await owner.query(
      `INSERT INTO public.chart_of_accounts (code,name,account_type,is_active)
       VALUES ($1,$2,'expense',true) RETURNING id`,
      [`SD-JE-${accountSuffix}-CR`, "SD Acceptance Journal Credit"],
    );

    const created = await request("/api/v1/journal-entries", maker.token, {
      method: "POST",
      body: { projectId, entryType: "manual", description: "SD acceptance balanced journal", entryDate: new Date().toISOString() },
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const journalId = created.body.journalEntry?.id;
    expect(journalId).toMatch(/^[0-9a-f-]{36}$/i);

    const lines = await request(`/api/v1/journal-entries/${journalId}/lines`, maker.token, {
      method: "POST",
      body: { lines: [
        { accountId: debitAccount.rows[0].id, debit: 1000, credit: 0, description: "SD debit", lineOrder: 1 },
        { accountId: creditAccount.rows[0].id, debit: 0, credit: 1000, description: "SD credit", lineOrder: 2 },
      ] },
    });
    expect(lines.status, JSON.stringify(lines.body)).toBe(201);

    const selfPost = await request(`/api/v1/journal-entries/${journalId}/post`, maker.token, {
      method: "POST", body: { reason: "SD maker cannot post own journal" },
    });
    expect(selfPost.status).toBe(403);

    const posted = await request(`/api/v1/journal-entries/${journalId}/post`, checker.token, {
      method: "POST", body: { reason: "SD independent checker approved balanced journal" },
    });
    expect(posted.status, JSON.stringify(posted.body)).toBe(200);
    expect(posted.body.journalEntry.status).toBe("posted");
    expect(posted.body.makerChecker).toEqual({ makerUserId: maker.userId, checkerUserId: checker.userId });

    const audit = await owner.query(
      `SELECT actor_user_id,action,metadata FROM public.audit_events
        WHERE target_type='journal_entry' AND target_id=$1::uuid AND action='journal_entry.posted'`,
      [journalId],
    );
    expect(audit.rowCount).toBe(1);
    expect(String(audit.rows[0].actor_user_id)).toBe(checker.userId);
    expect(audit.rows[0].metadata).toMatchObject({ makerChecker: true, makerUserId: maker.userId, checkerUserId: checker.userId });
  });

  it("writes report export audit events to the durable audit_events table", async () => {
    const result = await request("/api/v1/reports/export/audit", authToken, {
      method: "POST",
      body: { projectId, reportType: "projects", format: "csv", rowCount: 1, reason: "SD acceptance export audit" },
    });
    expect(result.status, JSON.stringify(result.body)).toBe(201);
    expect(result.body.status).toBe("recorded");
    const persisted = await owner.query(
      "SELECT actor_user_id,action,target_type,project_id,metadata,outcome FROM public.audit_events WHERE id=$1::uuid",
      [result.body.auditEventId],
    );
    expect(persisted.rowCount).toBe(1);
    expect(persisted.rows[0]).toMatchObject({
      actor_user_id: pkeUserId, action: "report.export.audit_recorded", target_type: "report_export",
      project_id: projectId, outcome: "success",
    });
    expect(persisted.rows[0].metadata).toMatchObject({ reportType: "projects", format: "csv", rowCount: 1 });
  });

  it("activates a canonical Project role using the runtime read-only permission allowlist", async () => {
    const privilege = await owner.query(
      "SELECT has_table_privilege('app_runtime_secure','public.pke_project_role_permission_allowlist','SELECT') AS can_read, has_table_privilege('app_runtime_secure','public.pke_project_role_permission_allowlist','INSERT') AS can_insert",
    );
    expect(privilege.rows[0]).toMatchObject({ can_read: true, can_insert: false });
    const activated = await request(`/api/v1/projects/${projectId}/role-templates/finance/activate`, pmToken, { method: "POST" });
    expect(activated.status, JSON.stringify(activated.body)).toBe(200);
    expect(activated.body).toMatchObject({ activated: true, assignedUsers: 0 });
    expect(activated.body.permissionCodes).toContain("finance.view");
  });

  it("replays the same PM project idempotently without creating a duplicate", async () => {
    const result = await request("/api/v1/pm/projects", pmToken, { method: "POST", body: {
      idempotencyKey, name: acceptanceProjectName, description: "SD-only PM acceptance lifecycle",
      buyerId, basisType: "buyer_agreement", basisReference: "SD-AGREEMENT-001",
      settlementUnit: "MT", targetQuantity: 125,
      commercialTerms: { namespace: "SD-", scenario: "acceptance" },
    } });
    expect(result.status, JSON.stringify(result.body)).toBe(201);
    expect(result.body.idempotentReplay).toBe(true);
    expect(result.body.project.id).toBe(projectId);
    const count = await owner.query("SELECT count(*)::int AS n FROM public.projects WHERE id=$1::uuid", [projectId]);
    expect(count.rows[0].n).toBe(1);
  });

  it("activates a Buyer Project role template through the runtime allowlist read path", async () => {
    const result = await request(`/api/v1/projects/${projectId}/role-templates/buyer/activate`, pmToken, { method: "POST", body: {} });
    expect(result.status, JSON.stringify(result.body)).toBe(200);
    expect(result.body).toMatchObject({ activated: true, role: { project_id: projectId, role_code: "buyer" } });
    expect(result.body.permissionCodes).toEqual(expect.arrayContaining([
      "buyer.requirement.view", "buyer.shipment.view", "documents.view", "shipment.view",
    ]));
    const persisted = await owner.query(
      `SELECT count(*)::int AS n FROM public.project_role_permissions rp
         JOIN public.project_roles r ON r.id=rp.project_role_id AND r.project_id=rp.project_id
         JOIN public.permissions p ON p.id=rp.permission_id
        WHERE rp.project_id=$1::uuid AND r.role_code='buyer' AND p.code IN
          ('buyer.requirement.view','buyer.shipment.view','documents.view','shipment.view')`, [projectId],
    );
    expect(persisted.rows[0].n).toBe(4);
  });

  it("activates the Finance Project role template without payment execution permissions", async () => {
    const result = await request(`/api/v1/projects/${projectId}/role-templates/finance/activate`, pmToken, { method: "POST", body: {} });
    expect(result.status, JSON.stringify(result.body)).toBe(200);
    expect(result.body).toMatchObject({ activated: true, role: { project_id: projectId, role_code: "finance" } });
    expect(result.body.permissionCodes).toEqual(expect.arrayContaining([
      "finance.view", "finance.create", "finance.update", "finance.delete", "reports.view", "manage_rab",
    ]));
    expect(result.body.permissionCodes.some((code: string) => /payment|cash_advance/i.test(code))).toBe(false);
    const persisted = await owner.query(
      `SELECT count(*)::int AS n FROM public.project_role_permissions rp
         JOIN public.project_roles r ON r.id=rp.project_role_id AND r.project_id=rp.project_id
        WHERE rp.project_id=$1::uuid AND r.role_code='finance'`, [projectId],
    );
    expect(persisted.rows[0].n).toBeGreaterThanOrEqual(11);
  });

  it("proves the authenticated Funder report-share lifecycle, recipient isolation, and revocation through the real API and RLS", async () => {
    const activated = await request(`/api/v1/projects/${projectId}/role-templates/funder/activate`, pmToken, {
      method: "POST", body: {},
    });
    expect(activated.status, JSON.stringify(activated.body)).toBe(200);
    expect(activated.body).toMatchObject({ activated: true, role: { project_id: projectId, role_code: "funder" } });
    expect(activated.body.permissionCodes).toContain("funder.view");

    const role = await owner.query(
      "SELECT id FROM public.project_roles WHERE project_id=$1::uuid AND role_code='funder' AND is_active=true",
      [projectId],
    );
    expect(role.rowCount).toBe(1);
    const funderRoleId = role.rows[0].id;

    async function createFunderFixture(label: string) {
      const authId = randomUUID();
      const user = await owner.query(
        `INSERT INTO public.users (email,name,role,is_active,neon_auth_user_id)
         VALUES ($1,$2,'viewer'::public.user_role,true,$3::uuid) RETURNING id`,
        [`sd-acceptance-${label.toLowerCase()}-${authId}@example.invalid`, `SD-ACCEPTANCE-${label}`, authId],
      );
      const userId = user.rows[0].id as string;
      const member = await owner.query(
        `INSERT INTO public.project_members (project_id,user_id,project_role_id,is_active)
         VALUES ($1::uuid,$2::uuid,$3::uuid,true) RETURNING id`,
        [projectId, userId, funderRoleId],
      );
      await owner.query(
        `INSERT INTO public.project_role_assignments
           (project_id,project_member_id,user_id,project_role_id,is_active,assigned_by)
         VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,true,$5::uuid)`,
        [projectId, member.rows[0].id, userId, funderRoleId, pmPkeUserId],
      );
      return { userId, token: await createTestJwt(authId, "viewer", false) };
    }

    const funder = await createFunderFixture("FUNDER-PRIMARY");
    const otherFunder = await createFunderFixture("FUNDER-OTHER");
    const report = await owner.query(
      `INSERT INTO public.report_runs
         (template_id,template_version,cutoff_at,requested_by,audience,project_id,status,idempotency_key,file_reference,report_payload)
       VALUES ('SD-ACCEPTANCE-FUNDER-REPORT',1,now(),$1::uuid,'funder',$2::uuid,'completed',$3,$4,$5::jsonb)
       RETURNING id`,
      [pmPkeUserId, projectId, randomUUID(), `SD-ACCEPTANCE/private-reports/${randomUUID()}.json`, JSON.stringify({ namespace: "SD-", report: "synthetic acceptance artifact" })],
    );
    const reportRunId = report.rows[0].id as string;
    const draft = await owner.query(
      `INSERT INTO public.report_runs
         (template_id,template_version,cutoff_at,requested_by,audience,project_id,status,idempotency_key,report_payload)
       VALUES ('SD-ACCEPTANCE-DRAFT-REPORT',1,now(),$1::uuid,'funder',$2::uuid,'draft',$3,$4::jsonb)
       RETURNING id`,
      [pmPkeUserId, projectId, randomUUID(), JSON.stringify({ namespace: "SD-", draft: true })],
    );

    const invalidRecipient = await request(`/api/v1/projects/${projectId}/funder/report-shares`, pmToken, {
      method: "POST", body: { reportRunId, funderUserId: pmPkeUserId },
    });
    expect(invalidRecipient.status).toBe(400);
    expect(invalidRecipient.body.code).toBe("FUNDER_ASSIGNMENT_REQUIRED");

    const draftShare = await request(`/api/v1/projects/${projectId}/funder/report-shares`, pmToken, {
      method: "POST", body: { reportRunId: draft.rows[0].id, funderUserId: funder.userId },
    });
    expect(draftShare.status).toBe(409);
    expect(draftShare.body.code).toBe("REPORT_NOT_SHAREABLE");

    const created = await request(`/api/v1/projects/${projectId}/funder/report-shares`, pmToken, {
      method: "POST", body: { reportRunId, funderUserId: funder.userId },
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    expect(created.body.share).toMatchObject({ project_id: projectId, report_run_id: reportRunId, funder_user_id: funder.userId });
    const shareId = created.body.share.id as string;

    const duplicate = await request(`/api/v1/projects/${projectId}/funder/report-shares`, pmToken, {
      method: "POST", body: { reportRunId, funderUserId: funder.userId },
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe("FUNDER_REPORT_ALREADY_SHARED");

    const adminList = await request(`/api/v1/projects/${projectId}/funder/report-shares`, pmToken);
    expect(adminList.status).toBe(200);
    expect(adminList.body.shares).toContainEqual(expect.objectContaining({ id: shareId, report_run_id: reportRunId }));

    const visible = await request(`/api/v1/funder/shared-reports?projectId=${projectId}`, funder.token);
    expect(visible.status, JSON.stringify(visible.body)).toBe(200);
    expect(visible.body.reports).toHaveLength(1);
    expect(visible.body.reports[0]).toMatchObject({ id: reportRunId, projectId, fileReference: expect.stringMatching(/^SD-ACCEPTANCE\//) });

    const isolated = await request(`/api/v1/funder/shared-reports?projectId=${projectId}`, otherFunder.token);
    expect(isolated.status, JSON.stringify(isolated.body)).toBe(200);
    expect(isolated.body.reports).toHaveLength(0);

    const managerDenied = await request(`/api/v1/projects/${projectId}/funder/report-shares`, funder.token);
    expect(managerDenied.status).toBe(403);

    const revoked = await request(`/api/v1/projects/${projectId}/funder/report-shares/${shareId}/revoke`, pmToken, {
      method: "PATCH", body: { reason: "SD acceptance recipient access revoked" },
    });
    expect(revoked.status, JSON.stringify(revoked.body)).toBe(200);
    expect(revoked.body).toMatchObject({ revoked: true, share: { id: shareId, revoked_by: pmPkeUserId } });

    const hiddenAfterRevoke = await request(`/api/v1/funder/shared-reports?projectId=${projectId}`, funder.token);
    expect(hiddenAfterRevoke.status).toBe(200);
    expect(hiddenAfterRevoke.body.reports).toHaveLength(0);

    const repeatedRevoke = await request(`/api/v1/projects/${projectId}/funder/report-shares/${shareId}/revoke`, pmToken, {
      method: "PATCH", body: { reason: "SD duplicate revoke attempt" },
    });
    expect(repeatedRevoke.status).toBe(404);

    const persisted = await owner.query(
      "SELECT revoked_at,revoked_by,revoke_reason FROM public.project_funder_report_shares WHERE id=$1::uuid",
      [shareId],
    );
    expect(persisted.rows[0]).toMatchObject({ revoked_by: pmPkeUserId, revoke_reason: "SD acceptance recipient access revoked" });
    expect(persisted.rows[0].revoked_at).toBeTruthy();
  }, 60000);

  it("accepts tracking events for a Driver and Transport Manager with independent review", async () => {
    for (const roleCode of ["transport_manager", "driver"]) {
      const activation = await request("/api/v1/projects/" + projectId + "/role-templates/" + roleCode + "/activate", pmToken, { method: "POST", body: {} });
      expect(activation.status, JSON.stringify(activation.body)).toBe(200);
    }
    async function createProjectRoleUser(roleCode: string, label: string) {
      const role = await owner.query("SELECT id FROM public.project_roles WHERE project_id=$1::uuid AND role_code=$2 AND is_active=true", [projectId, roleCode]);
      expect(role.rowCount).toBe(1);
      const authId = randomUUID();
      const user = await owner.query("INSERT INTO public.users (email,name,role,is_active,neon_auth_user_id) VALUES ($1,$2,'viewer'::public.user_role,true,$3::uuid) RETURNING id", ["sd-acceptance-" + label.toLowerCase() + "-" + authId + "@example.invalid", "SD-ACCEPTANCE-" + label, authId]);
      const userId = user.rows[0].id as string;
      const member = await owner.query("INSERT INTO public.project_members (project_id,user_id,project_role_id,is_active) VALUES ($1::uuid,$2::uuid,$3::uuid,true) RETURNING id", [projectId, userId, role.rows[0].id]);
      await owner.query("INSERT INTO public.project_role_assignments (project_id,project_member_id,user_id,project_role_id,is_active,assigned_by) VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,true,$5::uuid)", [projectId, member.rows[0].id, userId, role.rows[0].id, pmPkeUserId]);
      return { userId, token: await createTestJwt(authId, "viewer", false) };
    }
    const driver = await createProjectRoleUser("driver", "TRACKING-DRIVER");
    const maker = await createProjectRoleUser("transport_manager", "TRACKING-MAKER");
    const reviewer = await createProjectRoleUser("transport_manager", "TRACKING-REVIEWER");
    const leg = await owner.query("INSERT INTO public.transport_legs (project_id,origin,destination,distance_km,status) VALUES ($1::uuid,$2,$3,12.5,'planned') RETURNING id", [projectId, "SD-ORIGIN", "SD-WAREHOUSE"]);
    const trip = await owner.query("INSERT INTO public.truck_trips (project_id,transport_leg_id,driver_name,driver_user_id,license_plate,status) VALUES ($1::uuid,$2::uuid,$3,$4::uuid,$5,'scheduled') RETURNING id", [projectId, leg.rows[0].id, "SD-DRIVER-01", driver.userId, "SD-TRK-001"]);
    const truckTripId = trip.rows[0].id as string;
    const unassignedTrip = await owner.query("INSERT INTO public.truck_trips (project_id,transport_leg_id,driver_name,license_plate,status) VALUES ($1::uuid,$2::uuid,$3,$4,'scheduled') RETURNING id", [projectId, leg.rows[0].id, "SD-UNASSIGNED-DRIVER", "SD-TRK-UNASSIGNED"]);
    const hiddenTripCapture = await request("/api/v1/tracking-events", driver.token, { method: "POST", body: { truckTripId: unassignedTrip.rows[0].id, eventType: "departure", latitude: -1.2654, longitude: 116.8312, gpsAccuracy: 8, source: "SD-driver-device", idempotencyKey: "SD-TRACK-UNASSIGNED-" + randomUUID() } });
    expect(hiddenTripCapture.status).toBe(404);
    const assignedTrips = await request("/api/v1/truck-trips?projectId=" + projectId, driver.token);
    expect(assignedTrips.status, JSON.stringify(assignedTrips.body)).toBe(200);
    expect(assignedTrips.body.truckTrips.map((row: any) => row.id)).toEqual([truckTripId]);
    const assignedTripDetail = await request("/api/v1/truck-trips/" + truckTripId, driver.token);
    expect(assignedTripDetail.status, JSON.stringify(assignedTripDetail.body)).toBe(200);
    expect(assignedTripDetail.body.truckTrip.id).toBe(truckTripId);
    const driverPayload = { truckTripId, eventType: "departure", latitude: -1.2654, longitude: 116.8312, gpsAccuracy: 8, source: "SD-driver-device", captureTimestamp: new Date(Date.now() - 2000).toISOString(), notes: "SD driver own-event RLS readback", idempotencyKey: "SD-TRACK-DRIVER-" + randomUUID() };
    const driverCapture = await request("/api/v1/tracking-events", driver.token, { method: "POST", body: driverPayload });
    expect(driverCapture.status, JSON.stringify(driverCapture.body)).toBe(201);
    expect(driverCapture.body.trackingEvent.checker_id).toBe(driver.userId);
    const driverReplay = await request("/api/v1/tracking-events", driver.token, { method: "POST", body: driverPayload });
    expect(driverReplay.status).toBe(200);
    expect(driverReplay.body.idempotentReplay).toBe(true);
    const ownEvents = await request("/api/v1/tracking-events?projectId=" + projectId, driver.token);
    expect(ownEvents.status, JSON.stringify(ownEvents.body)).toBe(200);
    expect(ownEvents.body.trackingEvents.map((row: any) => row.id)).toEqual([driverCapture.body.trackingEvent.id]);
    const ownTripEvents = await request("/api/v1/tracking-events/trip/" + truckTripId, driver.token);
    expect(ownTripEvents.status, JSON.stringify(ownTripEvents.body)).toBe(200);
    expect(ownTripEvents.body.trackingEvents.map((row: any) => row.id)).toEqual([driverCapture.body.trackingEvent.id]);
    const payload = { truckTripId, eventType: "departure", latitude: -1.2655, longitude: 116.8313, gpsAccuracy: 8, source: "SD-acceptance-device", captureTimestamp: new Date(Date.now() - 1000).toISOString(), notes: "SD synthetic departure checkpoint", idempotencyKey: "SD-TRACK-" + randomUUID() };
    const captured = await request("/api/v1/tracking-events", maker.token, { method: "POST", body: payload });
    expect(captured.status, JSON.stringify(captured.body)).toBe(201);
    expect(captured.body.trackingEvent.status).toBe("unverified");
    const replay = await request("/api/v1/tracking-events", maker.token, { method: "POST", body: payload });
    expect(replay.status).toBe(200);
    expect(replay.body.idempotentReplay).toBe(true);
    const selfReview = await request("/api/v1/tracking-events/" + captured.body.trackingEvent.id + "/review", maker.token, { method: "PATCH", body: { status: "verified", reviewNote: "SD self review denied" } });
    expect(selfReview.status).toBe(403);
    expect(selfReview.body.code).toBe("MAKER_CHECKER_REQUIRED");
    const review = await request("/api/v1/tracking-events/" + captured.body.trackingEvent.id + "/review", reviewer.token, { method: "PATCH", body: { status: "verified", reviewNote: "SD independent review passed" } });
    expect(review.status, JSON.stringify(review.body)).toBe(200);
    expect(review.body.trackingEvent.status).toBe("verified");
    const persisted = await owner.query("SELECT status,checker_id FROM public.tracking_events WHERE id=$1::uuid", [captured.body.trackingEvent.id]);
    expect(persisted.rows[0]).toMatchObject({ status: "verified", checker_id: maker.userId });
  }, 60000);

  it("accepts a synthetic warehouse receipt and immutable inventory issue through the real API", async () => {
    const reviewerAuthId = randomUUID();
    const reviewer = await owner.query("INSERT INTO public.users (email,name,role,is_active,neon_auth_user_id) VALUES ($1,$2,'admin'::public.user_role,true,$3::uuid) RETURNING id", ["SD-ACCEPTANCE-WH-REVIEWER-" + reviewerAuthId + "@example.invalid", "SD-ACCEPTANCE-WH-REVIEWER", reviewerAuthId]);
    const reviewerUserId = reviewer.rows[0].id as string;
    const reviewerToken = await createTestJwt(reviewerAuthId, "admin", true);
    const lot = await request("/api/v1/inventory-lots", authToken, { method: "POST", body: { projectId, quantity: 0, unit: "MT", location: "SD-WH-01" } });
    expect(lot.status, JSON.stringify(lot.body)).toBe(201);
    const lotId = lot.body.inventoryLot.id as string;
    const badOpening = await request("/api/v1/inventory-lots", authToken, { method: "POST", body: { projectId, quantity: 5, unit: "MT", location: "SD-WH-01" } });
    expect(badOpening.status).toBe(409);
    expect(badOpening.body.code).toBe("OPENING_STOCK_MOVEMENT_REQUIRED");
    const receiptPayload = { projectId, lotId, receivedQuantity: 10, unit: "MT", conditionStatus: "SD-condition-good", weighbridgeTicketKey: "SD-WB-" + randomUUID(), checkTimestamp: new Date(Date.now() - 500).toISOString(), gpsLatitude: -1.2654, gpsLongitude: 116.8312, gpsAccuracy: 8, idempotencyKey: "SD-RECEIPT-" + randomUUID() };
    const receipt = await request("/api/v1/warehouse-receipts", authToken, { method: "POST", body: receiptPayload });
    expect(receipt.status, JSON.stringify(receipt.body)).toBe(201);
    expect(receipt.body.warehouseReceipt.status).toBe("pending");
    expect(receipt.body.warehouseReceipt.idempotency_key).toBe(receiptPayload.idempotencyKey);
    const replay = await request("/api/v1/warehouse-receipts", authToken, { method: "POST", body: receiptPayload });
    expect(replay.status).toBe(200);
    expect(replay.body.idempotentReplay).toBe(true);
    const selfReview = await request("/api/v1/warehouse-receipts/" + receipt.body.warehouseReceipt.id, authToken, { method: "PATCH", body: { status: "verified" } });
    expect(selfReview.status).toBe(403);
    expect(selfReview.body.code).toBe("RECEIPT_MAKER_CHECKER_REQUIRED");
    const review = await request("/api/v1/warehouse-receipts/" + receipt.body.warehouseReceipt.id, reviewerToken, { method: "PATCH", body: { status: "verified" } });
    expect(review.status, JSON.stringify(review.body)).toBe(200);
    expect(review.body.warehouseReceipt).toMatchObject({ status: "verified", reviewed_by: reviewerUserId, lot_id: lotId });
    const receiptLedger = await owner.query("SELECT l.quantity,l.location,m.movement_type,m.status AS movement_status FROM public.inventory_lots l JOIN public.inventory_movements m ON m.lot_id=l.id WHERE l.id=$1::uuid AND m.warehouse_receipt_id=$2::uuid", [lotId, receipt.body.warehouseReceipt.id]);
    expect(Number(receiptLedger.rows[0].quantity)).toBe(10);
    expect(receiptLedger.rows[0]).toMatchObject({ location: "SD-WH-01", movement_type: "receipt", movement_status: "posted" });
    const issuePayload = { projectId, lotId, movementType: "issue", quantity: 2, unit: "MT", sourceLocation: "SD-WH-01", reason: "SD synthetic dispatch", idempotencyKey: "SD-ISSUE-" + randomUUID() };
    const issue = await request("/api/v1/inventory-movements", authToken, { method: "POST", body: issuePayload });
    expect(issue.status, JSON.stringify(issue.body)).toBe(201);
    expect(issue.body.inventoryMovement).toMatchObject({ movement_type: "issue", status: "posted", idempotency_key: issuePayload.idempotencyKey });
    const issueReplay = await request("/api/v1/inventory-movements", authToken, { method: "POST", body: issuePayload });
    expect(issueReplay.status).toBe(200);
    expect(issueReplay.body.idempotentReplay).toBe(true);
    const finalBalance = await owner.query("SELECT quantity,held_quantity,reserved_quantity FROM public.inventory_lots WHERE id=$1::uuid", [lotId]);
    expect(Number(finalBalance.rows[0].quantity)).toBe(8);
    expect(Number(finalBalance.rows[0].held_quantity)).toBe(0);
    expect(Number(finalBalance.rows[0].reserved_quantity)).toBe(0);
  }, 60000);
  it("activates every project-scoped canonical role template through the real API and RLS allowlist", async () => {
    const templates = CANONICAL_ROLE_TEMPLATES.filter((template) => template.scope === "project");
    expect(templates).toHaveLength(38);
    for (const template of templates) {
      const activated = await request("/api/v1/projects/" + projectId + "/role-templates/" + template.code + "/activate", pmToken, { method: "POST", body: {} });
      expect(activated.status, template.code + ": " + JSON.stringify(activated.body)).toBe(200);
      expect(activated.body.activated).toBe(true);
      expect(activated.body.permissionCodes).toEqual(expect.arrayContaining([...template.permissionCodes]));
      const persisted = await owner.query("SELECT count(*)::int AS n FROM public.project_role_permissions rp JOIN public.permissions p ON p.id=rp.permission_id WHERE rp.project_role_id=$1::uuid AND p.is_active=true AND p.code = ANY($2::text[])", [activated.body.role.id, [...template.permissionCodes]]);
      expect(persisted.rows[0].n, template.code + " persisted permission count").toBe(template.permissionCodes.length);
    }
  }, 300000);

  it("accepts assigned Field Capture from an operational Field Manager and enforces replay and independent review", async () => {
    const role = await owner.query(
      "SELECT id FROM public.project_roles WHERE project_id=$1::uuid AND role_code='field_manager' AND is_active=true",
      [projectId],
    );
    expect(role.rowCount).toBe(1);
    const authId = randomUUID();
    const user = await owner.query(
      "INSERT INTO public.users (email,name,role,is_active,neon_auth_user_id) VALUES ($1,$2,'viewer'::public.user_role,true,$3::uuid) RETURNING id",
      [`sd-acceptance-field-manager-${authId}@example.invalid`, "SD-ACCEPTANCE-FIELD-MANAGER", authId],
    );
    const fieldUserId = user.rows[0].id as string;
    const member = await owner.query(
      "INSERT INTO public.project_members (project_id,user_id,project_role_id,is_active) VALUES ($1::uuid,$2::uuid,$3::uuid,true) RETURNING id",
      [projectId, fieldUserId, role.rows[0].id],
    );
    await owner.query(
      "INSERT INTO public.project_role_assignments (project_id,project_member_id,user_id,project_role_id,is_active,assigned_by) VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,true,$5::uuid)",
      [projectId, member.rows[0].id, fieldUserId, role.rows[0].id, pmPkeUserId],
    );
    const fieldToken = await createTestJwt(authId, "viewer", false);
    const dedupeKey = "SD-FIELD-CAPTURE-" + randomUUID();
    const workItem = await owner.query(
      `INSERT INTO public.project_work_items
       (project_id,work_item_type,title,description,priority,status,owner_role_code,assignee_user_id,created_by,dedupe_key)
       VALUES ($1::uuid,'task',$2,$3,'normal','open','field_manager',$4::uuid,$5::uuid,$6)
       RETURNING id`,
      [projectId, "SD-Field Capture assigned task", "SD acceptance-only Field Capture work item", fieldUserId, pmPkeUserId, dedupeKey],
    );
    const workItemId = workItem.rows[0].id as string;
    const assignedTasks = await request(`/api/v1/projects/${projectId}/work-items`, fieldToken);
    expect(assignedTasks.status, JSON.stringify(assignedTasks.body)).toBe(200);
    expect(assignedTasks.body.scope).toBe("assigned");
    expect(assignedTasks.body.workItems.map((row: any) => row.id)).toContain(workItemId);

    const captureId = randomUUID();
    const capturedAt = new Date().toISOString();
    const payload = {
      captureId,
      workItemId,
      captureKind: "checkpoint",
      note: "SD Field Capture operational RLS acceptance",
      capturedAt,
      latitude: -1.2654,
      longitude: 116.8312,
      gpsAccuracyM: 8,
      gpsCapturedAt: capturedAt,
    };
    const submitted = await request(`/api/v1/projects/${projectId}/field-captures/sync`, fieldToken, {
      method: "POST", body: payload,
    });
    expect(submitted.status, JSON.stringify(submitted.body)).toBe(201);
    expect(submitted.body.replay).toBe(false);
    expect(submitted.body.submission).toMatchObject({
      project_id: projectId,
      work_item_id: workItemId,
      actor_user_id: fieldUserId,
      local_capture_id: captureId,
      capture_kind: "checkpoint",
      status: "submitted",
    });

    const replay = await request(`/api/v1/projects/${projectId}/field-captures/sync`, fieldToken, {
      method: "POST", body: payload,
    });
    expect(replay.status, JSON.stringify(replay.body)).toBe(200);
    expect(replay.body.replay).toBe(true);
    expect(replay.body.submission.id).toBe(submitted.body.submission.id);

    const conflict = await request(`/api/v1/projects/${projectId}/field-captures/sync`, fieldToken, {
      method: "POST", body: { ...payload, note: "SD altered capture payload" },
    });
    expect(conflict.status).toBe(409);
    expect(conflict.body.code).toBe("FIELD_CAPTURE_PAYLOAD_CONFLICT");

    const ownSubmissions = await request(`/api/v1/projects/${projectId}/field-captures`, fieldToken);
    expect(ownSubmissions.status, JSON.stringify(ownSubmissions.body)).toBe(200);
    expect(ownSubmissions.body.canReview).toBe(false);
    expect(ownSubmissions.body.submissions.map((row: any) => row.id)).toContain(submitted.body.submission.id);

    const deniedReview = await request(
      `/api/v1/projects/${projectId}/field-captures/${submitted.body.submission.id}/review`,
      fieldToken,
      { method: "POST", body: { decision: "accepted" } },
    );
    expect(deniedReview.status).toBe(403);

    const reviewed = await request(
      `/api/v1/projects/${projectId}/field-captures/${submitted.body.submission.id}/review`,
      pmToken,
      { method: "POST", body: { decision: "accepted", reason: "" } },
    );
    expect(reviewed.status, JSON.stringify(reviewed.body)).toBe(200);
    expect(reviewed.body.reviewed).toBe(true);
    expect(reviewed.body.submission.status).toBe("accepted");
    const persisted = await owner.query(
      "SELECT s.status,e.reviewer_user_id,e.decision FROM public.project_field_capture_submissions s JOIN public.project_field_capture_review_events e ON e.submission_id=s.id WHERE s.id=$1::uuid",
      [submitted.body.submission.id],
    );
    expect(persisted.rows[0]).toMatchObject({ status: "accepted", reviewer_user_id: pmPkeUserId, decision: "accepted" });
  }, 60000);


  it("executes the PM-to-assignee Work Item golden lifecycle through the real API and RLS", async () => {
    for (const roleCode of ["field_manager", "driver"]) {
      const activation = await request(`/api/v1/projects/${projectId}/role-templates/${roleCode}/activate`, pmToken, { method: "POST", body: {} });
      expect(activation.status, JSON.stringify(activation.body)).toBe(200);
    }

    async function createAssignedRoleUser(roleCode: string, label: string) {
      const role = await owner.query(
        "SELECT id FROM public.project_roles WHERE project_id=$1::uuid AND role_code=$2 AND is_active=true",
        [projectId, roleCode],
      );
      expect(role.rowCount).toBe(1);
      const authId = randomUUID();
      const user = await owner.query(
        "INSERT INTO public.users (email,name,role,is_active,neon_auth_user_id) VALUES ($1,$2,'viewer'::public.user_role,true,$3::uuid) RETURNING id",
        [`sd-work-item-${label.toLowerCase()}-${authId}@example.invalid`, `SD-WORK-ITEM-${label}`, authId],
      );
      const userId = user.rows[0].id as string;
      const member = await owner.query(
        "INSERT INTO public.project_members (project_id,user_id,project_role_id,is_active) VALUES ($1::uuid,$2::uuid,$3::uuid,true) RETURNING id",
        [projectId, userId, role.rows[0].id],
      );
      await owner.query(
        "INSERT INTO public.project_role_assignments (project_id,project_member_id,user_id,project_role_id,is_active,assigned_by) VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,true,$5::uuid)",
        [projectId, member.rows[0].id, userId, role.rows[0].id, pmPkeUserId],
      );
      return { userId, token: await createTestJwt(authId, "viewer", false) };
    }

    const assignee = await createAssignedRoleUser("field_manager", "ASSIGNEE");
    const wrongRoleUser = await createAssignedRoleUser("driver", "WRONG-ROLE");
    const dedupeKey = "SD-WORK-ITEM-LIFECYCLE-" + randomUUID();
    const payload = {
      title: "SD acceptance: complete assigned Work Item lifecycle",
      description: "Synthetic acceptance-only PM to assignee workflow.",
      ownerRoleCode: "field_manager",
      assigneeUserId: assignee.userId,
      priority: "normal",
      dedupeKey,
    };

    const created = await request(`/api/v1/projects/${projectId}/work-items`, pmToken, { method: "POST", body: payload });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const workItemId = created.body.workItem.id as string;
    expect(created.body.workItem).toMatchObject({ project_id: projectId, owner_role_code: "field_manager", assignee_user_id: assignee.userId, status: "open" });

    const duplicate = await request(`/api/v1/projects/${projectId}/work-items`, pmToken, { method: "POST", body: payload });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe("WORK_ITEM_DUPLICATE");

    const assigneeQueue = await request(`/api/v1/projects/${projectId}/work-items`, assignee.token);
    expect(assigneeQueue.status, JSON.stringify(assigneeQueue.body)).toBe(200);
    expect(assigneeQueue.body.workItems.map((item: any) => item.id)).toContain(workItemId);

    const wrongRoleAttempt = await request(`/api/v1/projects/${projectId}/work-items/${workItemId}`, wrongRoleUser.token, {
      method: "PATCH", body: { action: "acknowledge" },
    });
    expect(wrongRoleAttempt.status).toBe(403);

    const acknowledge = await request(`/api/v1/projects/${projectId}/work-items/${workItemId}`, assignee.token, { method: "PATCH", body: { action: "acknowledge" } });
    expect(acknowledge.status, JSON.stringify(acknowledge.body)).toBe(200);
    expect(acknowledge.body.workItem.status).toBe("acknowledged");

    const start = await request(`/api/v1/projects/${projectId}/work-items/${workItemId}`, assignee.token, { method: "PATCH", body: { action: "start" } });
    expect(start.status, JSON.stringify(start.body)).toBe(200);
    expect(start.body.workItem.status).toBe("in_progress");

    const submit = await request(`/api/v1/projects/${projectId}/work-items/${workItemId}`, assignee.token, { method: "PATCH", body: { action: "submit" } });
    expect(submit.status, JSON.stringify(submit.body)).toBe(200);
    expect(submit.body.workItem.status).toBe("submitted");

    const resolve = await request(`/api/v1/projects/${projectId}/work-items/${workItemId}`, pmToken, { method: "PATCH", body: { action: "resolve" } });
    expect(resolve.status, JSON.stringify(resolve.body)).toBe(200);
    expect(resolve.body.workItem.status).toBe("resolved");

    const close = await request(`/api/v1/projects/${projectId}/work-items/${workItemId}`, pmToken, { method: "PATCH", body: { action: "close" } });
    expect(close.status, JSON.stringify(close.body)).toBe(200);
    expect(close.body.workItem.status).toBe("closed");

    const history = await request(`/api/v1/projects/${projectId}/work-items/${workItemId}/events`, pmToken);
    expect(history.status, JSON.stringify(history.body)).toBe(200);
    expect(history.body.events.map((event: any) => event.event_type)).toEqual([
      "created", "acknowledged", "started", "submitted", "resolved", "closed",
    ]);

    const notifications = await owner.query(
      "SELECT recipient_user_id,category FROM public.user_notifications WHERE work_item_id=$1::uuid ORDER BY created_at",
      [workItemId],
    );
    expect(notifications.rows.some((row: any) => row.recipient_user_id === assignee.userId)).toBe(true);
    expect(notifications.rows.some((row: any) => row.recipient_user_id === pmPkeUserId)).toBe(true);
    expect(notifications.rows.every((row: any) => [assignee.userId, pmPkeUserId].includes(row.recipient_user_id))).toBe(true);
  }, 60000);

  it("enforces Project-scoped work-item reads and recipient-scoped notifications through the real API and RLS", async () => {
    const workItemId = randomUUID();
    const dedupeKey = "SD-RLS-WORK-ITEM-" + randomUUID();
    await owner.query(
      `INSERT INTO public.project_work_items
       (id,project_id,work_item_type,title,description,priority,status,owner_role_code,assignee_user_id,created_by,dedupe_key)
       VALUES ($1::uuid,$2::uuid,'task','SD cross-Project RLS acceptance task','Synthetic RLS acceptance row','normal','open','pm',$3::uuid,$3::uuid,$4)`,
      [workItemId, projectId, pmPkeUserId, dedupeKey],
    );
    const createdEvent = await owner.query(
      `INSERT INTO public.project_work_item_events
       (work_item_id,project_id,event_type,actor_user_id,reason,payload)
       VALUES ($1::uuid,$2::uuid,'created',$3::uuid,'SD RLS acceptance fixture',$4::jsonb)
       RETURNING id`,
      [workItemId, projectId, pmPkeUserId, JSON.stringify({ namespace: "SD-", acceptance: true })],
    );
    const ownEvents = await request(`/api/v1/projects/${projectId}/work-items/${workItemId}/events`, pmToken);
    expect(ownEvents.status, JSON.stringify(ownEvents.body)).toBe(200);
    expect(ownEvents.body.events.map((event: any) => event.id)).toContain(createdEvent.rows[0].id);

    // The fixed SD-176 fixture is a real second Project in pke_acceptance.
    // A task ID from Project A must not become visible through Project B's route.
    const foreignProjectId = "d0000000-0000-4000-8000-000000000002";
    const foreignProject = await owner.query("SELECT id FROM public.projects WHERE id=$1::uuid", [foreignProjectId]);
    expect(foreignProject.rowCount).toBe(1);
    const crossProjectList = await request(`/api/v1/projects/${foreignProjectId}/work-items`, pmToken);
    expect(crossProjectList.status, JSON.stringify(crossProjectList.body)).toBe(200);
    expect(crossProjectList.body.workItems.map((item: any) => item.id)).not.toContain(workItemId);
    const crossProjectEvents = await request(`/api/v1/projects/${foreignProjectId}/work-items/${workItemId}/events`, pmToken);
    expect(crossProjectEvents.status, JSON.stringify(crossProjectEvents.body)).toBe(200);
    expect(crossProjectEvents.body.events).toHaveLength(0);
    const crossProjectMutation = await request(`/api/v1/projects/${foreignProjectId}/work-items/${workItemId}`, pmToken, {
      method: "PATCH", body: { action: "block", reason: "SD cross-Project access must be denied" },
    });
    expect(crossProjectMutation.status).toBe(404);

    const viewerAuthId = randomUUID();
    const viewer = await owner.query(
      `INSERT INTO public.users (email,name,role,is_active,neon_auth_user_id)
       VALUES ($1,'SD-RLS-UNASSIGNED-VIEWER','viewer'::public.user_role,true,$2::uuid)
       RETURNING id`,
      [`sd-rls-unassigned-${viewerAuthId}@example.invalid`, viewerAuthId],
    );
    const viewerUserId = viewer.rows[0].id as string;
    const viewerToken = await createTestJwt(viewerAuthId, "viewer", false);
    const unassignedTasks = await request(`/api/v1/projects/${projectId}/work-items`, viewerToken);
    expect(unassignedTasks.status, JSON.stringify(unassignedTasks.body)).toBe(200);
    expect(unassignedTasks.body.workItems.map((item: any) => item.id)).not.toContain(workItemId);
    const unassignedEvents = await request(`/api/v1/projects/${projectId}/work-items/${workItemId}/events`, viewerToken);
    expect(unassignedEvents.status, JSON.stringify(unassignedEvents.body)).toBe(200);
    expect(unassignedEvents.body.events).toHaveLength(0);

    const pmNotification = await owner.query(
      `INSERT INTO public.user_notifications
       (event_id,project_id,work_item_id,recipient_user_id,created_by,title,message,priority,category)
       VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$4::uuid,'SD recipient isolation: PM','Synthetic PM-only notification','normal','task_update')
       RETURNING id`,
      [randomUUID(), projectId, workItemId, pmPkeUserId],
    );
    const viewerNotification = await owner.query(
      `INSERT INTO public.user_notifications
       (event_id,project_id,work_item_id,recipient_user_id,created_by,title,message,priority,category)
       VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,'SD recipient isolation: viewer','Synthetic viewer-only notification','normal','task_update')
       RETURNING id`,
      [randomUUID(), projectId, workItemId, viewerUserId, pmPkeUserId],
    );
    const pmInbox = await request("/api/v1/notifications", pmToken);
    expect(pmInbox.status, JSON.stringify(pmInbox.body)).toBe(200);
    const pmInboxIds = pmInbox.body.notifications.map((notification: any) => notification.id);
    expect(pmInboxIds).toContain(pmNotification.rows[0].id);
    expect(pmInboxIds).not.toContain(viewerNotification.rows[0].id);
    const viewerInbox = await request("/api/v1/notifications", viewerToken);
    expect(viewerInbox.status, JSON.stringify(viewerInbox.body)).toBe(200);
    const viewerInboxIds = viewerInbox.body.notifications.map((notification: any) => notification.id);
    expect(viewerInboxIds).toContain(viewerNotification.rows[0].id);
    expect(viewerInboxIds).not.toContain(pmNotification.rows[0].id);

    const persistedEvents = await owner.query(
      "SELECT count(*)::int AS n FROM public.project_work_item_events WHERE work_item_id=$1::uuid AND project_id=$2::uuid",
      [workItemId, projectId],
    );
    expect(persistedEvents.rows[0].n).toBe(1);
  }, 60000);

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
    const revoked = await request(`/api/v1/admin/pm-appointments/${appointmentId}`, authToken, {
      method: "PATCH", body: { status: "revoked", reason: "SD acceptance final revocation" },
    });
    expect(revoked.status, JSON.stringify(revoked.body)).toBe(200);
    expect(revoked.body.appointment.status).toBe("revoked");
    const revokedCreate = await request("/api/v1/pm/projects", pmToken, { method: "POST", body: {
      idempotencyKey: randomUUID(), name: "SD-REVOKED-PM-BLOCKED", buyerId,
      basisType: "buyer_agreement", basisReference: "SD-REVOKED-AGREEMENT",
      settlementUnit: "MT", targetQuantity: 10,
    } });
    expect(revokedCreate.status).toBe(403);
    expect(revokedCreate.body.code).toBe("PM_APPOINTMENT_REQUIRED");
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
    expect(result.body?.code).not.toBe("RLS_TRANSACTION_SETUP_FAILED");
  });
});
