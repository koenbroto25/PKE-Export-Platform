import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = __dirname;
const INDEX_SRC = readFileSync(join(ROOT, "index.ts"), "utf8");

// Matches Express route registrations: app.METHOD("/api/v1/...", ...)
const ROUTE_RE = /app\.(get|post|patch|put|delete|use)\s*\(\s*["']([^"']+)["']/g;

function registerRoutes(src: string): { method: string; path: string }[] {
  const routes: { method: string; path: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = ROUTE_RE.exec(src)) !== null) {
    routes.push({ method: m[1].toUpperCase(), path: m[2] });
  }
  return routes;
}

describe("API route registry (regression)", () => {
  it("registers Project product specification snapshots against the existing schema", () => {
    const set = new Set(registerRoutes(INDEX_SRC).map((r) => `${r.method} ${r.path}`));
    expect(set.has("GET /api/v1/projects/:projectId/product-requirements")).toBe(true);
    expect(set.has("POST /api/v1/projects/:projectId/product-requirements")).toBe(true);
    expect(set.has("PATCH /api/v1/projects/:projectId/product-requirements/:requirementId")).toBe(true);
    expect(INDEX_SRC).toContain('"product_specs.view"');
    expect(INDEX_SRC).toContain('"product_specs.create"');
    expect(INDEX_SRC).toContain('"product_specs.update"');
    expect(INDEX_SRC).toContain("public.project_product_specifications");
    expect(INDEX_SRC).toContain("contract_specification_snapshot");
    expect(INDEX_SRC).toContain("MASTER_SPEC_APPROVAL_REQUIRED");
    expect(INDEX_SRC).toContain("APPROVED_SPEC_SNAPSHOT_IMMUTABLE");
    expect(INDEX_SRC).not.toContain("project_product_requirements");
  });

  it("registers P2-A facility catalog and public candidate CRUD with Project permission gates", () => {
    const set = new Set(registerRoutes(INDEX_SRC).map((r) => `${r.method} ${r.path}`));
    expect(set.has("GET /api/v1/projects/:projectId/pks-sites/catalog")).toBe(true);
    expect(set.has("GET /api/v1/projects/:projectId/pks-candidates")).toBe(true);
    expect(set.has("POST /api/v1/projects/:projectId/pks-candidates")).toBe(true);
    expect(set.has("PATCH /api/v1/projects/:projectId/pks-candidates/:candidateId")).toBe(true);
    expect(INDEX_SRC).toContain("p2a_master_data_candidates");
    expect(INDEX_SRC).toContain("Only Platform Admin may change candidate verification status.");
    expect(INDEX_SRC).toContain("sourceUrl && !/^https?:\\/\\//i.test(sourceUrl)");
  });

  it("registers P2-A Project PKS participation endpoints with scoped edit permission", () => {
    const set = new Set(registerRoutes(INDEX_SRC).map((r) => `${r.method} ${r.path}`));
    expect(set.has("GET /api/v1/projects/:projectId/pks-sites")).toBe(true);
    expect(set.has("POST /api/v1/projects/:projectId/pks-sites")).toBe(true);
    expect(set.has("PATCH /api/v1/projects/:projectId/pks-sites/:participationId")).toBe(true);
    expect(INDEX_SRC).toContain('"pks.site.view"');
    expect(INDEX_SRC).toContain('"pks.participation.manage"');
    expect(INDEX_SRC).toContain("project_pks_site_participation");
  });


  it("registers P15 Project-scoped master-data change requests with Admin-only approval", () => {
    const set = new Set(registerRoutes(INDEX_SRC).map((r) => r.method + " " + r.path));
    expect(set.has("GET /api/v1/projects/:projectId/master-data-change-requests")).toBe(true);
    expect(set.has("POST /api/v1/projects/:projectId/master-data-change-requests")).toBe(true);
    expect(set.has("PATCH /api/v1/projects/:projectId/master-data-change-requests/:requestId")).toBe(true);
    expect(INDEX_SRC).toContain('"pks.master_data.change_request.view"');
    expect(INDEX_SRC).toContain('"pks.master_data.change_request.manage"');
    expect(INDEX_SRC).toContain("PM may only submit a draft; approval is Admin-only.");
    expect(INDEX_SRC).toContain("Canonical data changed after submission");
  });

  it("registers P15 Admin-only verification routes for organizations, facilities and products", () => {
    const set = new Set(registerRoutes(INDEX_SRC).map((r) => r.method + " " + r.path));
    expect(set.has("PATCH /api/v1/projects/:projectId/master-data/organizations/:organizationId/verification")).toBe(true);
    expect(set.has("PATCH /api/v1/projects/:projectId/master-data/facilities/:facilityId/verification")).toBe(true);
    expect(set.has("PATCH /api/v1/projects/:projectId/master-data/products/:productId/classification")).toBe(true);
    expect(INDEX_SRC).toContain("requireAuth, requireAdmin");
    expect(INDEX_SRC).toContain("Evidence document must be approved, checksum-verified and belong to this Project.");
  });

  it("registers P15 evidence-linked quality sample and result APIs", () => {
    const set = new Set(registerRoutes(INDEX_SRC).map((r) => r.method + " " + r.path));
    expect(set.has("GET /api/v1/projects/:projectId/quality-samples")).toBe(true);
    expect(set.has("PATCH /api/v1/projects/:projectId/quality-samples/:sampleId/mark-tested")).toBe(true);
    expect(set.has("POST /api/v1/projects/:projectId/quality-samples")).toBe(true);
    expect(set.has("POST /api/v1/projects/:projectId/quality-samples/:sampleId/results")).toBe(true);
    expect(set.has("PATCH /api/v1/projects/:projectId/quality-samples/:sampleId/review")).toBe(true);
    expect(set.has("PATCH /api/v1/projects/:projectId/quality-results/:resultId/review")).toBe(true);
    expect(INDEX_SRC).toContain("Quality result lacks complete sample-linked evidence or measurement provenance.");
    expect(INDEX_SRC).toContain("Tested samples require an approved lab report and laboratory.");
  });

  it("allows assigned Drivers or Project logistics viewers to read only RLS-visible truck-trip detail", () => {
    const routeStart = INDEX_SRC.indexOf('app.get("/api/v1/truck-trips/:id"');
    const routeEnd = INDEX_SRC.indexOf('app.patch("/api/v1/truck-trips/:id"', routeStart);
    const detailRoute = INDEX_SRC.slice(routeStart, routeEnd);
    expect(routeStart).toBeGreaterThanOrEqual(0);
    expect(detailRoute).toContain("SELECT project_id FROM truck_trips WHERE id = $1::uuid");
    expect(detailRoute).toContain('requireAnyProjectPermissionInProject(req, res, projectId, ["logistics.view", "record_truck_trips"])');
    expect(detailRoute).toContain("WHERE id = $1::uuid AND project_id = $2::uuid");
    expect(detailRoute).toContain("SELECT * FROM truck_trips WHERE id = $1::uuid AND project_id = $2::uuid");
  });

  it("constrains truck-trip updates by both identifier and the authorized Project", () => {
    const routeStart = INDEX_SRC.indexOf('app.patch("/api/v1/truck-trips/:id"');
    const routeEnd = INDEX_SRC.indexOf('// ============================================', routeStart);
    const route = INDEX_SRC.slice(routeStart, routeEnd);
    expect(route).toContain('requireProjectPermission(req, res, scopeRows[0].project_id, "logistics.update")');
    expect(route).toContain("WHERE id = $1::uuid AND project_id = $8::uuid RETURNING *");
    expect(route).toContain("projectId");
  });

  it("scopes buyer detail to an authorized Project, except Admin global master access", () => {
    const routeStart = INDEX_SRC.indexOf('app.get("/api/v1/buyers/:id"');
    const routeEnd = INDEX_SRC.indexOf('app.get("/api/v1/contracts/:id"', routeStart);
    const route = INDEX_SRC.slice(routeStart, routeEnd);
    expect(route).toContain('requireProjectPermission(req, res, projectId, "finance.view")');
    expect(route).toContain("JOIN projects p ON p.contract_program_id=cp.id");
    expect(route).toContain("WHERE b.id=$1::uuid AND p.id=$2::uuid");
    expect(route).toContain("!req.user?.isAdmin");
    expect(route).toContain("SELECT * FROM buyers WHERE id = $1::uuid AND is_active=true");
  });

  it("scopes tracking-event trip reads to the Project used for permission authorization", () => {
    const routeStart = INDEX_SRC.indexOf('app.get("/api/v1/tracking-events/trip/:tripId"');
    const routeEnd = INDEX_SRC.indexOf("app.get(\"/api/v1/buyers", routeStart);
    const route = INDEX_SRC.slice(routeStart, routeEnd);
    expect(route).toContain('requireAnyProjectPermissionInProject(req, res, trips[0].project_id, ["logistics.view", "record_truck_trips", "verify_checkpoints"])');
    expect(route).toContain("JOIN truck_trips tt ON tt.id=te.truck_trip_id");
    expect(route).toContain("AND tt.project_id = $2::uuid");
    expect(route).toContain("[req.params.tripId, trips[0].project_id]");
  });

  it("constrains both legacy and canonical document status updates by authorized Project", () => {
    const legacyStart = INDEX_SRC.indexOf('app.patch("/api/v1/documents/:id"');
    const legacyEnd = INDEX_SRC.indexOf("// ============================================", legacyStart);
    const legacy = INDEX_SRC.slice(legacyStart, legacyEnd);
    expect(legacy).toContain("pke_project_document_project_id");
    expect(legacy).toContain('requireProjectDocumentPermission(req, res, projectId, "documents.update")');
    expect(legacy).toContain("WHERE id = $4::uuid AND project_id = $5::uuid");
    expect(legacy).toContain("[status, notes || null, reviewerId, req.params.id, projectId]");

    const canonicalStart = INDEX_SRC.indexOf('app.patch("/api/v1/project-export-documents/:id"');
    const canonicalEnd = INDEX_SRC.indexOf("// ============================================", canonicalStart);
    const canonical = INDEX_SRC.slice(canonicalStart, canonicalEnd);
    expect(canonical).toContain('requireProjectDocumentPermission(req, res, existingRows[0].project_id, "documents.update")');
    expect(canonical).toContain("WHERE id = $4::uuid AND project_id = $5::uuid RETURNING *");
    expect(canonical).toContain("[status, notes || null, reviewerId, req.params.id, existingRows[0].project_id]");
  });

  it("constrains warehouse receipt updates by the authorized Project", () => {
    const routeStart = INDEX_SRC.indexOf('app.patch("/api/v1/warehouse-receipts/:id"');
    const routeEnd = INDEX_SRC.indexOf('app.get("/api/v1/inventory-lots"', routeStart);
    const route = INDEX_SRC.slice(routeStart, routeEnd);
    expect(route).toContain('requireProjectPermission(req, res, receipt.project_id, "warehouse.update")');
    expect(route).toContain("WHERE id=$1::uuid AND project_id=$10::uuid RETURNING *");
  });

  it("constrains contract, cycle policy and contract-program updates by authorized Project", () => {
    const contracts = INDEX_SRC.slice(INDEX_SRC.indexOf('app.patch("/api/v1/contracts/:id"'), INDEX_SRC.indexOf('app.post("/api/v1/contracts"'));
    const cycles = INDEX_SRC.slice(INDEX_SRC.indexOf('app.patch("/api/v1/cycle-policies/:id"'), INDEX_SRC.indexOf('// Cash on Board: exactly one payment obligation'));
    const programs = INDEX_SRC.slice(INDEX_SRC.indexOf('app.patch("/api/v1/contract-programs/:id"'), INDEX_SRC.indexOf('// Project create (transaction'));
    expect(contracts).toContain("WHERE id = $1::uuid AND project_id = $7::uuid RETURNING *");
    expect(cycles).toContain("WHERE id = $1::uuid AND project_id = $6::uuid RETURNING *");
    expect(programs).toContain("WHERE id = $1::uuid AND project_id = $11::uuid");
  });

  it("constrains reservation release and expiry mutations by authorized Project", () => {
    const release = INDEX_SRC.slice(INDEX_SRC.indexOf('app.patch("/api/v1/inventory-reservations/:id/release"'), INDEX_SRC.indexOf('app.patch("/api/v1/inventory-reservations/:id/expire"'));
    const expire = INDEX_SRC.slice(INDEX_SRC.indexOf('app.patch("/api/v1/inventory-reservations/:id/expire"'), INDEX_SRC.indexOf("// Inventory holds"));
    expect(release).toContain("WHERE id = $1::uuid AND project_id = $4::uuid");
    expect(expire).toContain("WHERE id = $1::uuid AND project_id = $4::uuid");
  });

  it("aligns tracking-event API permission mapping with prepared RLS policy and event types", () => {
    const routeStart=INDEX_SRC.indexOf('app.post("/api/v1/tracking-events"');
    const routeEnd=INDEX_SRC.indexOf("\napp.",routeStart);
    const route=INDEX_SRC.slice(routeStart,routeEnd);
    for(const eventType of ["departure","checkpoint","arrival","weighbridge","receipt","exception"])expect(route).toContain(eventType);
    expect(route).toContain('normalizedEventType === "receipt" ? "warehouse.receipt.create"');
    expect(route).toContain('normalizedEventType === "checkpoint" ? "verify_checkpoints"');
    expect(route).toContain('"record_truck_trips"');
    expect(route).toContain("requireProjectPermission(req, res, tripProjectId, requiredPermission)");
    expect(route).toContain("actorId");
  });

  it("constrains shipment-allocation updates by the authorized Project", () => {
    const routeStart = INDEX_SRC.indexOf('app.patch("/api/v1/shipment-allocations/:id"');
    const routeEnd = INDEX_SRC.indexOf('// ============================================', routeStart);
    const route = INDEX_SRC.slice(routeStart, routeEnd);
    expect(route).toContain('requireProjectPermission(req, res, allocation.project_id, "shipping.update")');
    expect(route).toContain("WHERE id = $1::uuid AND project_id = $5::uuid");
    expect(route).toContain("allocation.project_id");
  });

  it("constrains journal posting by Project and draft state after authorization", () => {
    const routeStart = INDEX_SRC.indexOf('app.post("/api/v1/journal-entries/:id/post"');
    const routeEnd = INDEX_SRC.indexOf('app.patch("/api/v1/shipment-allocations/:id"', routeStart);
    const route = INDEX_SRC.slice(routeStart, routeEnd);
    expect(route).toContain('requireProjectPermission(req, res, entryRows[0].project_id, "accounting.post")');
    expect(route).toContain("WHERE id = $1::uuid AND project_id = $3::uuid AND status = 'draft'");
    expect(route).toContain("entryRows[0].project_id");
  });

  it("registers P16 authenticated port and warehouse read surfaces with Project permission gates", () => {
    const set = new Set(registerRoutes(INDEX_SRC).map((r) => r.method + " " + r.path));
    for (const route of [
      "GET /api/v1/ports",
      "GET /api/v1/ports/:portId",
      "GET /api/v1/warehouses",
      "GET /api/v1/warehouses/:warehouseId",
    ]) expect(set.has(route)).toBe(true);
    expect(INDEX_SRC).toContain('requireP16ReadAccess(req, res, projectId, "port.view")');
    expect(INDEX_SRC).toContain('requireP16ReadAccess(req, res, projectId, "warehouse.view")');
    expect(INDEX_SRC).toContain("return requireProjectPermission(req, res, projectId, permissionCode)");
    expect(INDEX_SRC).toContain("public.pke_is_platform_admin() AS is_admin");
    expect(INDEX_SRC).toContain('assessmentMode: "advisory_only"');
    expect(INDEX_SRC).toContain("effective_verification_status");
    expect(INDEX_SRC).toContain("NULLIF(btrim(p.source_reference),'') IS NULL");
    expect(INDEX_SRC).toContain('canManage: req.user?.isAdmin === true');
  });

  it("registers exactly one handler per method+path (no duplicate route groups)", () => {
    const routes = registerRoutes(INDEX_SRC).filter((r) => r.method !== "USE");
    const seen = new Set<string>();
    const duplicates: string[] = [];
    for (const r of routes) {
      const key = `${r.method} ${r.path}`;
      if (seen.has(key)) duplicates.push(key);
      seen.add(key);
    }
    expect(duplicates).toEqual([]);
  });

  it("allows only health and signed webhook routes before global API authentication", () => {
    const authMount = INDEX_SRC.indexOf('app.use("/api/v1", async (req: express.Request, res: express.Response, next: express.NextFunction) => {');
    expect(authMount).toBeGreaterThan(0);
    const preAuthRoutes = registerRoutes(INDEX_SRC.slice(0, authMount))
      .filter((route) => route.path.startsWith("/api/v1") && route.method !== "USE")
      .map((route) => `${route.method} ${route.path}`)
      .sort();
    expect(preAuthRoutes).toEqual([
      "GET /api/v1/admin/provisioning/status",
      "GET /api/v1/health",
      "GET /api/v1/health/live",
      "POST /api/v1/webhooks/neon-auth",
    ].sort());
    expect(INDEX_SRC).toContain('app.get("/api/v1/admin/provisioning/status", (req: express.Request, _res: express.Response, next: express.NextFunction) => { req.db = pool; next(); }, requireAuth, requireAdmin');
    const webhookStart = INDEX_SRC.indexOf('app.post("/api/v1/webhooks/neon-auth"');
    const webhookEnd = INDEX_SRC.indexOf('app.get("/api/v1/admin/provisioning/status"', webhookStart);
    expect(INDEX_SRC.slice(webhookStart, webhookEnd)).toContain("verifyNeonAuthWebhook");
    expect(INDEX_SRC).not.toContain("bootstrap-first-admin");
    expect(INDEX_SRC).not.toContain("PKE_PERSISTENT_AUTH_UAT_BRANCH");
  });

  it("keeps the three required /api/v1 middleware mounts (auth + RLS transaction + phase schema gates)", () => {
    const mounts = registerRoutes(INDEX_SRC).filter((r) => r.method === "USE" && r.path === "/api/v1");
    expect(mounts).toHaveLength(3);
  });

  it("keeps one correct handler per reconciled method+path", () => {
    const routes = registerRoutes(INDEX_SRC);
    const set = new Set(routes.map((r) => `${r.method} ${r.path}`));
    const expected = [
      "GET /api/v1/health",
      "GET /api/v1/me",
      "GET /api/v1/contract-programs",
      "POST /api/v1/contract-programs",
      "GET /api/v1/projects",
      "POST /api/v1/projects",
      "GET /api/v1/fx-rates",
      "POST /api/v1/fx-rates",
      "GET /api/v1/fx-exposure",
      "POST /api/v1/fx-exposure",
      "GET /api/v1/notifications",
      "PATCH /api/v1/notifications/:id/read",
      "GET /api/v1/roles",
      "GET /api/v1/rab",
      "POST /api/v1/rab",
      "GET /api/v1/users",
      "POST /api/v1/admin/users/:id/password-reset",
    ];
    for (const e of expected) expect(set.has(e)).toBe(true);
  });

  it("does not register routes against tables absent from Production", () => {
    const absentTables = ["document_registry", "rab_items", "payments", "compliance_rules", "compliance_documents"];
    const body = INDEX_SRC;
    for (const table of absentTables) {
      // Check for actual SQL table references, not substrings in route paths
      expect(body).not.toMatch(new RegExp(`(FROM|INTO|UPDATE|JOIN|TABLE)\\s+"?${table}"?`, "i"));
    }
  });

  it("maps fx_rates to Production columns (from_currency_id/to_currency_id/rate_date/rate_source)", () => {
    expect(INDEX_SRC).toContain("from_currency_id");
    expect(INDEX_SRC).toContain("to_currency_id");
    expect(INDEX_SRC).toContain("rate_date");
    expect(INDEX_SRC).toContain("rate_source");
    expect(INDEX_SRC).not.toMatch(/\bfrom_currency\b/);
    expect(INDEX_SRC).not.toMatch(/\bto_currency\b/);
    const fxInsertBlock = INDEX_SRC.slice(INDEX_SRC.indexOf("INSERT INTO fx_rates"));
    expect(fxInsertBlock).not.toMatch(/\bfrom_currency\b/);
    expect(fxInsertBlock).not.toMatch(/\bto_currency\b/);
  });

  it("registers P08 compliance document routes backed by Production tables", () => {
    const set = new Set(registerRoutes(INDEX_SRC).map((r) => `${r.method} ${r.path}`));
    const expected = [
      "GET /api/v1/regulatory-knowledge",
      "GET /api/v1/country-packs",
      "GET /api/v1/projects/:projectId/document-requirements",
      "GET /api/v1/projects/:projectId/documents",
      "POST /api/v1/projects/:projectId/documents",
      "PATCH /api/v1/documents/:id",
    ];
    for (const e of expected) expect(set.has(e)).toBe(true);
  });

  it("does not use absent document tables (document_registry, compliance_documents, compliance_rules)", () => {
    const absentTables = ["document_registry", "compliance_documents", "compliance_rules"];
    const body = INDEX_SRC;
    for (const table of absentTables) {
      expect(body).not.toContain(table);
    }
  });

  it("queries regulatory_sources not mock data in regulatory-knowledge", () => {
    expect(INDEX_SRC).toContain("FROM regulatory_sources");
    expect(INDEX_SRC).not.toContain("FDA registration");
    expect(INDEX_SRC).not.toContain("Placeholder country pack data");
  });

  it("queries country_export_document_requirements not mock data in country-packs", () => {
    expect(INDEX_SRC).toContain("FROM country_export_document_requirements");
    expect(INDEX_SRC).toContain("JOIN export_document_types");
    expect(INDEX_SRC).not.toContain("China PKE Standard");
  });

  it("registers P05 storage status and presigned URL routes", () => {
    const set = new Set(registerRoutes(INDEX_SRC).map((r) => `${r.method} ${r.path}`));
    const expected = [
      "GET /api/v1/storage/status",
      "POST /api/v1/storage/presigned-upload",
      "GET /api/v1/storage/presigned-download/*objectKey",
    ];
    for (const e of expected) expect(set.has(e)).toBe(true);
  });

  it("uses project_export_documents table for document CRUD", () => {
    expect(INDEX_SRC).toContain("FROM project_export_documents");
    expect(INDEX_SRC).toContain("FROM project_export_document_requirements");
    expect(INDEX_SRC).toContain("sha256_checksum");
    expect(INDEX_SRC).toContain("object_key");
    expect(INDEX_SRC).toContain("version_no");
  });

  it("scopes notification reads and mark-read to recipient_user_id", () => {
    expect(INDEX_SRC).toContain("FROM user_notifications");
    expect(INDEX_SRC).toContain("WHERE recipient_user_id = $1::uuid");
    expect(INDEX_SRC).not.toContain("FROM notifications");
  });

  it("registers P07 RAB routes backed by Production rab table", () => {
    const set = new Set(registerRoutes(INDEX_SRC).map((r) => `${r.method} ${r.path}`));
    const expected = [
      "GET /api/v1/rab",
      "POST /api/v1/rab",
    ];
    for (const e of expected) expect(set.has(e)).toBe(true);
  });

  it("uses rab table not rab_items for RAB CRUD", () => {
    expect(INDEX_SRC).toContain("FROM rab");
    expect(INDEX_SRC).toContain("INSERT INTO rab");
    expect(INDEX_SRC).not.toContain("rab_items");
  });

  it("registers P07 chart-of-accounts routes", () => {
    const set = new Set(registerRoutes(INDEX_SRC).map((r) => `${r.method} ${r.path}`));
    const expected = [
      "GET /api/v1/chart-of-accounts",
      "POST /api/v1/chart-of-accounts",
    ];
    for (const e of expected) expect(set.has(e)).toBe(true);
  });

  it("registers PATCH operating-profile route alongside PUT", () => {
    const set = new Set(registerRoutes(INDEX_SRC).map((r) => `${r.method} ${r.path}`));
    const expected = [
      "PUT /api/v1/projects/:projectId/operating-profile",
      "PATCH /api/v1/projects/:projectId/operating-profile",
    ];
    for (const e of expected) expect(set.has(e)).toBe(true);
  });

  it("registers P05/P07 fail-closed payment-instructions routes (503 unavailable)", () => {
    const set = new Set(registerRoutes(INDEX_SRC).map((r) => `${r.method} ${r.path}`));
    const expected = [
      "GET /api/v1/payment-instructions",
      "POST /api/v1/payment-instructions",
      "PATCH /api/v1/payment-instructions/:id",
    ];
    for (const e of expected) expect(set.has(e)).toBe(true);
  });

  it("registers buyer/supplier project scope routes with project_members join", () => {
    const set = new Set(registerRoutes(INDEX_SRC).map((r) => `${r.method} ${r.path}`));
    const expected = [
      "GET /api/v1/buyer-projects",
      "GET /api/v1/supplier-projects",
    ];
    for (const e of expected) expect(set.has(e)).toBe(true);
  });

  it("uses project_members for buyer/supplier project scope, not client-supplied scope", () => {
    expect(INDEX_SRC).toContain("FROM project_members pm");
    expect(INDEX_SRC).toContain("pm.user_id = $1::uuid");
    expect(INDEX_SRC).toContain("pm.is_active = true");
  });

  it("does not register duplicate literal HTTP method/path handlers in the canonical TypeScript API", () => {
    const keys = registerRoutes(INDEX_SRC)
      .filter((route) => route.method !== "USE")
      .map((route) => `${route.method} ${route.path}`);
    const duplicates = keys.filter((key, index) => keys.indexOf(key) !== index);
    expect(duplicates).toEqual([]);
  });


  it("keeps API routes behind the global authentication and request-scoped RLS boundaries", () => {
    const authBoundary = INDEX_SRC.indexOf('app.use("/api/v1", async (req: express.Request, res: express.Response, next: express.NextFunction) => {');
    const rlsBoundary = INDEX_SRC.indexOf("// P03_RLS_REQUEST_TRANSACTION_MIDDLEWARE");
    expect(authBoundary).toBeGreaterThanOrEqual(0);
    expect(rlsBoundary).toBeGreaterThan(authBoundary);

    const routePattern = /app\.(get|post|patch|put|delete)\s*\(\s*["'](\/api\/v1\/[^"']+)["']/g;
    const registrations: Array<{ method: string; path: string; index: number }> = [];
    let match: RegExpExecArray | null;
    while ((match = routePattern.exec(INDEX_SRC)) !== null) {
      registrations.push({ method: match[1].toUpperCase(), path: match[2], index: match.index });
    }

    const beforeAuth = registrations.filter((route) => route.index < authBoundary);
    expect(beforeAuth.map(({ method, path }) => `${method} ${path}`)).toEqual([
      "GET /api/v1/health/live",
      "GET /api/v1/health",
      "POST /api/v1/webhooks/neon-auth",
      "GET /api/v1/admin/provisioning/status",
    ]);

    const provisioning = beforeAuth[3];
    const provisioningEnd = registrations.find((route) => route.index > provisioning.index)?.index ?? INDEX_SRC.length;
    const provisioningSource = INDEX_SRC.slice(provisioning.index, provisioningEnd);
    expect(provisioningSource).toContain("requireAuth");
    expect(provisioningSource).toContain("requireAdmin");

    const webhook = beforeAuth[2];
    const webhookEnd = registrations.find((route) => route.index > webhook.index)?.index ?? INDEX_SRC.length;
    const webhookSource = INDEX_SRC.slice(webhook.index, webhookEnd);
    expect(webhookSource).toContain("verifyNeonAuthWebhook");
    expect(webhookSource).toContain('NEON_AUTH_WEBHOOK_ENABLED !== "true"');

    const routesAfterGlobalAuth = registrations.filter((route) => route.index > authBoundary);
    expect(routesAfterGlobalAuth.length).toBeGreaterThan(200);
  });

  it("keeps appointment-first PM mutations on the authenticated Admin/PM and database-function paths", () => {
    const routeSource = (path: string) => {
      const start = INDEX_SRC.indexOf(`app.post("${path}"`);
      expect(start).toBeGreaterThanOrEqual(0);
      const next = INDEX_SRC.indexOf('app.', start + 8);
      return INDEX_SRC.slice(start, next < 0 ? INDEX_SRC.length : next);
    };

    const appoint = routeSource("/api/v1/admin/pm-appointments");
    expect(appoint).toContain("requireAuth, requireAdmin");
    expect(appoint).toContain("pke_admin_appoint_pm");

    const createProject = routeSource("/api/v1/pm/projects");
    expect(createProject).toContain("requireAuth");
    expect(createProject).toContain("isValidPMProjectCreateInput");
    expect(createProject).toContain("pke_pm_create_project");

    const transfer = routeSource("/api/v1/admin/projects/:projectId/pm-transfer");
    expect(transfer).toContain("requireAuth, requireAdmin");
    expect(transfer).toContain("pke_admin_transfer_project_pm");
  });

});
