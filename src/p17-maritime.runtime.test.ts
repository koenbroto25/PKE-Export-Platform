import { describe, expect, it } from "vitest";
import { registerP17MaritimeRoutes } from "./p17-maritime.js";

type GateOverrides = {
  unsafeRls?: number;
  functionCount?: number;
  triggerCount?: number;
  adminPendingSelect?: number;
  adminReviewUpdate?: number;
  projectReviewSelect?: number;
  projectScopedLegacySelect?: number;
};

function makeHarness(overrides: GateOverrides = {}) {
  const routes = new Map<string, Function[]>();
  let gate: Function | undefined;
  const deps: any = {
    requireAuth: (_req: any, _res: any, next: Function) => next(),
    requireAdmin: (_req: any, _res: any, next: Function) => next(),
    requireProjectPermission: async () => true,
    uuidPattern: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    privateStorage: {
      status: () => ({ available: false, bucket: null }),
      validateObjectKey: () => ({ ok: false }),
      validateFileMetadata: () => ({ ok: false }),
      presignedUpload: async () => ({}),
      verifyObject: async () => ({}),
    },
  };
  const app: any = {
    use: (handler: Function) => { gate = handler; },
    get: (path: string, ...handlers: Function[]) => routes.set("GET " + path, handlers),
    post: (path: string, ...handlers: Function[]) => routes.set("POST " + path, handlers),
    put: (path: string, ...handlers: Function[]) => routes.set("PUT " + path, handlers),
    patch: (path: string, ...handlers: Function[]) => routes.set("PATCH " + path, handlers),
    delete: (path: string, ...handlers: Function[]) => routes.set("DELETE " + path, handlers),
  };
  registerP17MaritimeRoutes(app, deps);

  const queries: string[] = [];
  const db = {
    query: async (sql: string, params: any[] = []) => {
      queries.push(sql);
      if (sql.includes("FROM pg_class c") && sql.includes("c.relname=ANY")) {
        return { rows: [{ found_count: params[0].length, unsafe_count: overrides.unsafeRls ?? 0 }] };
      }
      if (sql.includes("FROM pg_proc p") && sql.includes("p.prosecdef IS TRUE")) {
        return { rows: [{ function_count: overrides.functionCount ?? 4 }] };
      }
      if (sql.includes("FROM pg_trigger t") && sql.includes("pke_project_role_permission_allowlist_guard")) {
        return { rows: [{ trigger_count: overrides.triggerCount ?? 2 }] };
      }
      if (sql.includes("FROM pg_policies") && sql.includes("vessel_tracking_positions")) {
        return { rows: [{
          admin_pending_select: overrides.adminPendingSelect ?? 1,
          admin_review_update: overrides.adminReviewUpdate ?? 1,
          project_review_select: overrides.projectReviewSelect ?? 1,
          project_scoped_legacy_select: overrides.projectScopedLegacySelect ?? 1,
        }] };
      }
      return { rows: [] };
    },
  };

  return { routes, deps, gate: gate!, db, queries };
}

async function runGate(harness: ReturnType<typeof makeHarness>, path: string, method = "GET") {
  const req: any = { path, method, db: harness.db, user: null };
  const res: any = {
    statusCode: 200,
    body: null,
    status(code: number) { this.statusCode = code; return this; },
    json(body: unknown) { this.body = body; return this; },
  };
  let nextCalled = false;
  await harness.gate(req, res, () => { nextCalled = true; });
  return { res, nextCalled };
}

describe("P17 maritime runtime release gate and current route registry", () => {
  it("fails closed when any protected table lacks RLS or an applicable policy", async () => {
    const h = makeHarness({ unsafeRls: 1 });
    const { res, nextCalled } = await runGate(h, "/api/v1/admin/maritime/port-crosswalk");
    expect(res.statusCode).toBe(503);
    expect(res.body.code).toBe("P17_RLS_RELEASE_BLOCKED");
    expect(nextCalled).toBe(false);
  });

  it("fails closed when the four canonical permission guard functions are incomplete", async () => {
    const h = makeHarness({ functionCount: 3 });
    const { res, nextCalled } = await runGate(h, "/api/v1/admin/maritime/port-crosswalk");
    expect(res.statusCode).toBe(503);
    expect(res.body.code).toBe("P17_PERMISSION_GUARD_BLOCKED");
    expect(nextCalled).toBe(false);
  });

  it("fails closed when canonical role allowlist enforcement triggers are incomplete", async () => {
    const h = makeHarness({ triggerCount: 1 });
    const { res, nextCalled } = await runGate(h, "/api/v1/admin/maritime/port-crosswalk");
    expect(res.statusCode).toBe(503);
    expect(res.body.code).toBe("P17_ROLE_GUARD_BLOCKED");
    expect(nextCalled).toBe(false);
  });

  it("fails closed until all four legacy AIS Project-scope policies are present", async () => {
    const h = makeHarness({ projectReviewSelect: 0 });
    const { res, nextCalled } = await runGate(h, "/api/v1/projects/00000000-0000-4000-8000-000000000001/vessel-positions");
    expect(res.statusCode).toBe(503);
    expect(res.body.code).toBe("P17_LEGACY_POSITION_SCOPE_BLOCKED");
    expect(nextCalled).toBe(false);
  });

  it("allows protected P17 requests only after every RLS, permission-function, trigger and AIS policy check passes", async () => {
    const h = makeHarness();
    const { res, nextCalled } = await runGate(h, "/api/v1/admin/maritime/port-crosswalk");
    expect(res.statusCode).toBe(200);
    expect(nextCalled).toBe(true);
    expect(h.queries).toHaveLength(4);
  });

  it("registers current Project vessel-position read and Admin-only queue/review routes", () => {
    const h = makeHarness();
    const projectRoute = h.routes.get("GET /api/v1/projects/:projectId/vessel-positions");
    const adminQueue = h.routes.get("GET /api/v1/admin/maritime/vessel-positions");
    const adminReview = h.routes.get("PATCH /api/v1/admin/maritime/vessel-positions/:id/review");
    expect(projectRoute).toBeDefined();
    expect(adminQueue).toBeDefined();
    expect(adminReview).toBeDefined();
    expect(projectRoute?.[0]).toBe(h.deps.requireAuth);
    expect(adminQueue?.[0]).toBe(h.deps.requireAuth);
    expect(adminQueue?.[1]).toBe(h.deps.requireAdmin);
    expect(adminReview?.[0]).toBe(h.deps.requireAuth);
    expect(adminReview?.[1]).toBe(h.deps.requireAdmin);
    expect(h.routes.has("GET /api/v1/projects/:projectId/vessel-positions/review-queue")).toBe(false);
  });

  it("does not run the P17 release database gate for unrelated health requests", async () => {
    const h = makeHarness();
    const { res, nextCalled } = await runGate(h, "/api/v1/health", "GET");
    expect(res.statusCode).toBe(200);
    expect(nextCalled).toBe(true);
    expect(h.queries).toHaveLength(0);
  });
});
