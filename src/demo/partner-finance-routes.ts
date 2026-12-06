import type { Express, Request, Response } from "express";
import { getDemoState, nextDemoId, touchDemoState, listDemoUsers, canDemoUserAccessProject } from "./store.ts";
import { demoRequireProjectPermission, demoRequireAnyPermission } from "./auth.ts";

const state = () => getDemoState() as any;
const now = () => new Date().toISOString();
const send = (res: Response, body: any, status = 200) => res.status(status).json(body);
const rows = (key: string): any[] => (state()[key] ||= []);
const text = (v: any, min = 2, max = 240) => typeof v === "string" && v.trim().length >= min && v.trim().length <= max;
const positive = (v: any) => Number.isFinite(Number(v)) && Number(v) > 0;

function audit(type: string, req: Request, projectId: string, entity: any, details: any = {}) {
  state().events.unshift({
    id: nextDemoId("EVENT"), event_type: type, project_id: projectId,
    entity_id: entity?.id || null, actor_user_id: (req as any).user?.id || null,
    details, server_timestamp: now(), source: "manual_trial_synthetic", demo: true,
  });
}
function project(req: Request, res: Response, permission: string | string[]) {
  const allowed = Array.isArray(permission)
    ? demoRequireAnyPermission(req, res, permission)
    : demoRequireProjectPermission(req, res, permission);
  if (!allowed) return null;
  const id = String(req.params.projectId || req.params.id || req.query.projectId || req.query.project_id || req.body?.projectId || req.body?.project_id || "");
  const p = state().projects.find((x: any) => x.id === id);
  if (!p || !canDemoUserAccessProject((req as any).demo.session, p)) {
    send(res, { error: "Project not found", code: "DEMO_PROJECT_NOT_FOUND", demo: true }, 404);
    return null;
  }
  return p;
}
function seedReferenceData() {
  const s = state();
  if (!Array.isArray(s.demoFacilities) || !s.demoFacilities.length) s.demoFacilities = [{
    id: "DEMO-FACILITY-0001", name: "Synthetic PKS Training Facility", code: "SIM-PKS-001",
    facility_type: "pks", city: "Synthetic Location", province: "Synthetic Province",
    country_code: "ID", operating_status: "unknown", verification_status: "unverified",
    source_reference: "SYNTHETIC TRAINING FIXTURE", is_seed_data: true, demo: true,
  }];
  if (!Array.isArray(s.demoProducts) || !s.demoProducts.length) s.demoProducts = [
    { id: "DEMO-PRODUCT-0001", product_code: "PKE", product_name: "Palm Kernel Expeller", is_active: true, is_seed_data: true, demo: true },
  ];
  if (!Array.isArray(s.demoCurrencies) || !s.demoCurrencies.length) s.demoCurrencies = [
    { id: "DEMO-CURRENCY-IDR", code: "IDR", name: "Indonesian Rupiah", is_functional: true, is_active: true, demo: true },
    { id: "DEMO-CURRENCY-USD", code: "USD", name: "US Dollar", is_functional: false, is_active: true, demo: true },
    { id: "DEMO-CURRENCY-CNY", code: "CNY", name: "Chinese Yuan", is_functional: false, is_active: true, demo: true },
  ];
  if (!Array.isArray(s.pksParticipations)) s.pksParticipations = [];
  if (!Array.isArray(s.pksCandidates)) s.pksCandidates = [];
  if (!Array.isArray(s.productRequirements)) s.productRequirements = [];
  if (!Array.isArray(s.apInvoices)) s.apInvoices = [];
  if (!Array.isArray(s.arInvoices)) s.arInvoices = [];
  if (!Array.isArray(s.cashAdvances)) s.cashAdvances = [];
  if (s.cashAdvances.length === 0 && s.projects?.[0]) {
    const project = s.projects[0];
    const requestor = listDemoUsers().find((x: any) => x.id === project.pm_user_id && x.role === "pm");
    if (requestor) s.cashAdvances.push({ id: "DEMO-CASH-ADVANCE-0001", project_id: project.id, requestor_id: requestor.id, amount: 2500000, currency_id: "DEMO-CURRENCY-IDR", purpose: "Synthetic project operating advance — training scenario only", advance_date: "2026-12-04", approval_status: "pending", created_at: "2026-12-04T00:00:00.000Z", updated_at: "2026-12-04T00:00:00.000Z", demo: true, training_seed: true });
  }
  if (!Array.isArray(s.funderReportShares)) s.funderReportShares = [];
}

export function registerDemoPartnerFinanceRoutes(app: Express) {
  // PKS/KCP master directory is synthetic and read-only; Project participation is separately mutable.
  app.get("/api/v1/projects/:projectId/pks-sites/catalog", (req, res) => {
    const p = project(req, res, "facility.view"); if (!p) return;
    seedReferenceData();
    return send(res, { facilities: rows("demoFacilities").filter((x: any) => x.is_active !== false), demo: true, readOnly: true });
  });
  app.get("/api/v1/projects/:projectId/pks-sites", (req, res) => {
    const p = project(req, res, ["pks.site.view", "pks.participation.manage"]); if (!p) return;
    seedReferenceData();
    const facilities = rows("demoFacilities");
    const participations = rows("pksParticipations").filter((x: any) => x.project_id === p.id).map((x: any) => {
      const facility = facilities.find((f: any) => f.id === x.pks_site_id) || {};
      return { ...x, facility_name: facility.name || x.facility_name, facility_code: facility.code || x.facility_code, facility_type: facility.facility_type || x.facility_type, facility_verification_status: facility.verification_status || "unverified", supplier_name: x.supplier_name || null };
    });
    return send(res, { participations, canManage: (req as any).demo.permissions.includes("pks.participation.manage") || (req as any).user.role === "admin", demo: true });
  });
  app.post("/api/v1/projects/:projectId/pks-sites", (req, res) => {
    const p = project(req, res, "pks.participation.manage"); if (!p) return;
    seedReferenceData();
    const facilityId = String(req.body?.pksSiteId || "");
    const facility = rows("demoFacilities").find((x: any) => x.id === facilityId && x.is_active !== false);
    if (!facility) return send(res, { error: "Synthetic facility not found in the master catalogue", code: "DEMO_FACILITY_NOT_FOUND", demo: true }, 404);
    if (rows("pksParticipations").some((x: any) => x.project_id === p.id && x.pks_site_id === facilityId)) return send(res, { error: "Facility already linked to this Project", code: "DEMO_PKS_PARTICIPATION_EXISTS", demo: true }, 409);
    const record = { id: nextDemoId("PKS-PARTICIPATION"), project_id: p.id, pks_site_id: facilityId, project_facility_label: facility.name, facility_name: facility.name, facility_code: facility.code, facility_type: facility.facility_type, status: ["proposed", "active", "suspended", "closed"].includes(req.body?.status) ? req.body.status : "proposed", contracted_capacity_mt_month: null, allocated_capacity_mt_month: null, facility_verification_status: facility.verification_status, is_seed_data: true, created_at: now(), updated_at: now(), demo: true };
    rows("pksParticipations").unshift(record); audit("pks_project_participation_created", req, p.id, record); touchDemoState();
    return send(res, { participation: record, demo: true }, 201);
  });
  app.patch("/api/v1/projects/:projectId/pks-sites/:id", (req, res) => {
    const p = project(req, res, "pks.participation.manage"); if (!p) return;
    const record = rows("pksParticipations").find((x: any) => x.id === req.params.id && x.project_id === p.id);
    if (!record) return send(res, { error: "Project facility participation not found", demo: true }, 404);
    const b = req.body || {};
    for (const [key, field, max] of [["projectFacilityLabel","project_facility_label",200],["projectLocationNotes","project_location_notes",500],["operationalContactName","operational_contact_name",160],["operationalContactEmail","operational_contact_email",254],["operationalContactPhone","operational_contact_phone",50],["projectTerms","project_terms",2000],["notes","notes",2000]] as any[]) {
      if (b[key] !== undefined) { if (b[key] !== null && (typeof b[key] !== "string" || b[key].length > max)) return send(res, { error: `Invalid ${key}`, demo: true }, 400); record[field] = b[key]; }
    }
    for (const [key, field] of [["contractedCapacityMtMonth","contracted_capacity_mt_month"],["allocatedCapacityMtMonth","allocated_capacity_mt_month"]] as any[]) {
      if (b[key] !== undefined) { const value = b[key] === null ? null : Number(b[key]); if (value !== null && (!Number.isFinite(value) || value < 0)) return send(res, { error: `Invalid ${key}`, demo: true }, 400); record[field] = value; }
    }
    if (b.status !== undefined) { if (!["proposed","active","suspended","closed"].includes(b.status)) return send(res, { error: "Invalid participation status", demo: true }, 400); record.status = b.status; }
    if (b.deliveryWindow !== undefined) record.delivery_window = b.deliveryWindow;
    record.updated_at = now(); audit("pks_project_participation_updated", req, p.id, record); touchDemoState();
    return send(res, { participation: record, demo: true });
  });

  // Candidate register: candidate records are not verified counterparties or facilities.
  app.get("/api/v1/projects/:projectId/pks-candidates", (req, res) => {
    const p = project(req, res, ["pks.master_data.change_request.view", "pks.master_data.change_request.manage"]); if (!p) return;
    return send(res, { candidates: rows("pksCandidates").filter((x: any) => x.project_id === p.id), canManage: (req as any).demo.permissions.includes("pks.master_data.change_request.manage") || (req as any).user.role === "admin", canVerify: ["admin","platform_admin"].includes((req as any).user.role), demo: true });
  });
  app.post("/api/v1/projects/:projectId/pks-candidates", (req, res) => {
    const p = project(req, res, "pks.master_data.change_request.manage"); if (!p) return;
    const b = req.body || {};
    if (!text(b.candidateName, 2, 240) || !text(b.sourceName, 2, 180) || !text(b.sourceReference, 2, 240)) return send(res, { error: "Candidate name, source name, and traceable source reference are required", code: "DEMO_CANDIDATE_SOURCE_REQUIRED", demo: true }, 400);
    if (b.sourceUrl && !/^https:\/\//i.test(String(b.sourceUrl))) return send(res, { error: "Candidate source URL must use HTTPS", demo: true }, 400);
    const record = { id: nextDemoId("PKS-CANDIDATE"), project_id: p.id, candidate_type: ["organization","facility"].includes(b.candidateType) ? b.candidateType : "organization", candidate_name: b.candidateName.trim(), candidate_category: b.candidateCategory || null, location_text: b.locationText || null, source_name: b.sourceName.trim(), source_url: b.sourceUrl || null, source_reference: b.sourceReference.trim(), source_type: b.sourceType === "public_candidate" ? "public_candidate" : "manual", source_snapshot: b.sourceSnapshot || {}, verification_status: "unverified", notes: b.notes || null, is_seed_data: false, created_by: (req as any).user.id, created_at: now(), updated_at: now(), demo: true };
    rows("pksCandidates").unshift(record); audit("pks_candidate_created", req, p.id, record); touchDemoState();
    return send(res, { candidate: record, demo: true }, 201);
  });
  app.patch("/api/v1/projects/:projectId/pks-candidates/:id", (req, res) => {
    const p = project(req, res, "pks.master_data.change_request.manage"); if (!p) return;
    const record = rows("pksCandidates").find((x: any) => x.id === req.params.id && x.project_id === p.id);
    if (!record) return send(res, { error: "Candidate not found", demo: true }, 404);
    const b = req.body || {};
    if (b.verificationStatus !== undefined) {
      if (!["admin","platform_admin"].includes((req as any).user.role)) return send(res, { error: "Only Admin may record candidate verification", code: "DEMO_CANDIDATE_REVIEW_FORBIDDEN", demo: true }, 403);
      if (!["unverified","submitted","under_review","verified","rejected","expired"].includes(b.verificationStatus)) return send(res, { error: "Invalid candidate verification state", demo: true }, 400);
      record.verification_status = b.verificationStatus;
    }
    for (const [key, field, max] of [["candidateName","candidate_name",240],["candidateCategory","candidate_category",160],["locationText","location_text",300],["notes","notes",2000]] as any[]) {
      if (b[key] !== undefined) { if (typeof b[key] !== "string" || b[key].length > max) return send(res, { error: `Invalid ${key}`, demo: true }, 400); record[field] = b[key]; }
    }
    record.updated_at = now(); audit("pks_candidate_updated", req, p.id, record); touchDemoState();
    return send(res, { candidate: record, demo: true });
  });

  // Project-specific product requirements; numeric thresholds are never invented.
  app.get("/api/v1/projects/:projectId/product-requirements", (req, res) => {
    const p = project(req, res, ["product.requirement.view","product.requirement.manage"]); if (!p) return;
    seedReferenceData();
    const user = (req as any).user;
    const canCreate = (req as any).demo.permissions.includes("product.requirement.manage") || user.role === "admin";
    return send(res, { requirements: rows("productRequirements").filter((x: any) => x.project_id === p.id), products: rows("demoProducts"), canManage: canCreate, canCreate, canUpdate: canCreate, canApprove: ["admin","platform_admin"].includes(user.role), demo: true });
  });
  app.post("/api/v1/projects/:projectId/product-requirements", (req, res) => {
    const p = project(req, res, "product.requirement.manage"); if (!p) return;
    const b = req.body || {};
    const product = rows("demoProducts").find((x: any) => x.id === b.productId && x.is_active);
    if (!product || !text(b.requirementCode, 2, 120) || !text(b.specificationLabel, 2, 240) || !text(b.sourceReference, 2, 240)) return send(res, { error: "Active product, requirement code, specification label, and source reference are required", code: "DEMO_PRODUCT_REQUIREMENT_INVALID", demo: true }, 400);
    const record = { id: nextDemoId("PRODUCT-REQ"), project_id: p.id, product_id: product.id, requirement_code: b.requirementCode.trim(), specification_label: b.specificationLabel.trim(), measurement_basis: b.measurementBasis || "as_received", specification_data: b.specificationData || {}, test_methods: b.testMethods || {}, source_type: "manual", source_reference: b.sourceReference.trim(), source_snapshot: b.sourceSnapshot || {}, approval_status: "draft", notes: b.notes || null, created_by: (req as any).user.id, created_at: now(), updated_at: now(), demo: true };
    rows("productRequirements").unshift(record); audit("product_requirement_created", req, p.id, record); touchDemoState();
    return send(res, { requirement: record, demo: true }, 201);
  });
  app.patch("/api/v1/projects/:projectId/product-requirements/:id", (req, res) => {
    const p = project(req, res, "product.requirement.manage"); if (!p) return;
    const record = rows("productRequirements").find((x: any) => x.id === req.params.id && x.project_id === p.id);
    if (!record) return send(res, { error: "Product requirement not found", demo: true }, 404);
    const b = req.body || {};
    if (b.approvalStatus !== undefined) {
      if (!["admin","platform_admin"].includes((req as any).user.role)) return send(res, { error: "Only Admin may approve product requirements", code: "DEMO_PRODUCT_REQUIREMENT_REVIEW_FORBIDDEN", demo: true }, 403);
      if (!["draft","submitted","approved","rejected"].includes(b.approvalStatus)) return send(res, { error: "Invalid approval status", demo: true }, 400);
      record.approval_status = b.approvalStatus;
    }
    if (b.specificationLabel !== undefined) record.specification_label = String(b.specificationLabel).slice(0,240);
    if (b.measurementBasis !== undefined) record.measurement_basis = String(b.measurementBasis).slice(0,120);
    if (b.specificationData !== undefined) record.specification_data = b.specificationData;
    if (b.testMethods !== undefined) record.test_methods = b.testMethods;
    if (b.notes !== undefined) record.notes = b.notes;
    record.updated_at = now(); audit("product_requirement_updated", req, p.id, record); touchDemoState();
    return send(res, { requirement: record, demo: true });
  });

  // Finance subledger read/write follows canonical finance.view/create grants; this never executes payment.
  app.get("/api/v1/currencies", (_req, res) => {
    seedReferenceData(); return send(res, { currencies: rows("demoCurrencies"), demo: true, readOnly: true });
  });
  app.get("/api/v1/vendors", (req, res) => {
    const p = project(req, res, "finance.view"); if (!p) return;
    const ids = new Set(p.supplier_ids || []);
    return send(res, { vendors: state().suppliers.filter((x: any) => ids.has(x.id)).map((x: any) => ({ ...x, supplier_id: x.id })), demo: true });
  });
  app.get("/api/v1/ap-invoices", (req, res) => {
    const p = project(req, res, "finance.view"); if (!p) return;
    return send(res, { apInvoices: rows("apInvoices").filter((x: any) => x.project_id === p.id), demo: true });
  });
  app.post("/api/v1/ap-invoices", (req, res) => {
    const p = project(req, res, "finance.create"); if (!p) return;
    const b = req.body || {}, amount = Number(b.invoiceAmount), tax = Number(b.taxAmount ?? 0);
    if (!p.supplier_ids?.includes(b.supplierId) || !text(b.invoiceNumber, 2, 120) || !b.invoiceDate || !/^[A-Z]{3}$/.test(String(b.currencyCode || "")) || !Number.isFinite(amount) || amount <= 0 || !Number.isFinite(tax) || tax < 0) return send(res, { error: "Valid Project supplier, invoice/date, currency and amounts are required", code: "DEMO_AP_INVOICE_INVALID", demo: true }, 400);
    seedReferenceData();
    const currency = rows("demoCurrencies").find((x: any) => x.code === b.currencyCode);
    if (!currency) return send(res, { error: "Currency is invalid or inactive", demo: true }, 400);
    const total = Math.round((amount + tax) * 100) / 100;
    const record = { id: nextDemoId("AP-INVOICE"), project_id: p.id, supplier_id: b.supplierId, invoice_number: b.invoiceNumber.trim(), invoice_date: b.invoiceDate, due_date: b.dueDate || null, currency_id: currency.id, currency_code: currency.code, invoice_amount: amount, tax_amount: tax, total_amount: total, verification_status: "pending", three_way_match: false, paid_amount: 0, outstanding_amount: total, created_by: (req as any).user.id, created_at: now(), updated_at: now(), demo: true };
    rows("apInvoices").unshift(record); audit("ap_invoice_created", req, p.id, record); touchDemoState();
    return send(res, { apInvoice: record, demo: true }, 201);
  });
  app.get("/api/v1/ar-invoices", (req, res) => {
    const p = project(req, res, "finance.view"); if (!p) return;
    return send(res, { arInvoices: rows("arInvoices").filter((x: any) => x.project_id === p.id), demo: true });
  });
  app.post("/api/v1/ar-invoices", (req, res) => {
    const p = project(req, res, "finance.create"); if (!p) return;
    const b = req.body || {}, amount = Number(b.invoiceAmount);
    if (b.buyerMasterId !== p.buyer_id || !text(b.invoiceNumber, 2, 120) || !b.invoiceDate || !/^[A-Z]{3}$/.test(String(b.currencyCode || "")) || !Number.isFinite(amount) || amount <= 0) return send(res, { error: "Valid Project buyer, invoice/date, currency and amount are required", code: "DEMO_AR_INVOICE_INVALID", demo: true }, 400);
    seedReferenceData();
    const currency = rows("demoCurrencies").find((x: any) => x.code === b.currencyCode);
    if (!currency) return send(res, { error: "Currency is invalid or inactive", demo: true }, 400);
    const quantity = b.acceptedQuantity === undefined ? null : Number(b.acceptedQuantity);
    const price = b.sellingPrice === undefined ? null : Number(b.sellingPrice);
    if (quantity !== null && (!Number.isFinite(quantity) || quantity <= 0) || price !== null && (!Number.isFinite(price) || price < 0)) return send(res, { error: "Invalid accepted quantity or selling price", demo: true }, 400);
    const record = { id: nextDemoId("AR-INVOICE"), project_id: p.id, buyer_master_id: p.buyer_id, buyer_id: null, invoice_number: b.invoiceNumber.trim(), invoice_date: b.invoiceDate, due_date: b.dueDate || null, currency_id: currency.id, currency_code: currency.code, invoice_amount: amount, accepted_quantity: quantity, unit: b.unit || "MT", selling_price: price, total_amount: amount, related_shipment_id: b.relatedShipmentId || null, approval_status: "pending", settlement_status: "open", created_by: (req as any).user.id, created_at: now(), updated_at: now(), demo: true };
    rows("arInvoices").unshift(record); audit("ar_invoice_created", req, p.id, record); touchDemoState();
    return send(res, { arInvoice: record, demo: true }, 201);
  });

  app.get("/api/v1/inventory-movements", (req, res) => {
    const p = project(req, res, "inventory.view"); if (!p) return;
    return send(res, { inventoryMovements: rows("inventoryMovements").filter((x: any) => x.project_id === p.id), demo: true });
  });
  app.get("/api/v1/cash-advances", (req, res) => {
    seedReferenceData();
    const p = project(req, res, ["finance.view","finance.cash_advance.request"]); if (!p) return;
    const user = (req as any).user;
    const visible = rows("cashAdvances").filter((x: any) => x.project_id === p.id && (user.role === "finance" || x.requestor_id === user.id));
    return send(res, { cashAdvances: visible, canRequest: (req as any).demo.permissions.includes("finance.cash_advance.request"), canApprove: user.role === "finance" && (req as any).demo.permissions.includes("finance.update"), canViewAll: user.role === "finance", demo: true });
  });
  app.post("/api/v1/cash-advances", (req, res) => {
    const p = project(req, res, "finance.cash_advance.request"); if (!p) return;
    const b = req.body || {};
    seedReferenceData();
    if (!positive(b.amount) || !rows("demoCurrencies").some((x: any) => x.id === b.currencyId) || !text(b.purpose, 5, 1000) || !/^\d{4}-\d{2}-\d{2}$/.test(String(b.advanceDate || ""))) return send(res, { error: "Valid amount, currency, purpose and advance date are required", code: "DEMO_CASH_ADVANCE_INVALID", demo: true }, 400);
    const record = { id: nextDemoId("CASH-ADVANCE"), project_id: p.id, requestor_id: (req as any).user.id, amount: Number(b.amount), currency_id: b.currencyId, purpose: b.purpose.trim(), advance_date: b.advanceDate, approval_status: "pending", created_at: now(), updated_at: now(), demo: true };
    rows("cashAdvances").unshift(record); audit("cash_advance_requested", req, p.id, record); touchDemoState();
    return send(res, { cashAdvance: record, demo: true }, 201);
  });
  app.patch("/api/v1/cash-advances/:id/decision", (req, res) => {
    if (!demoRequireAnyPermission(req, res, ["finance.update"])) return;
    const record = rows("cashAdvances").find((x: any) => x.id === req.params.id);
    if (!record) return send(res, { error: "Cash Advance not found", demo: true }, 404);
    const p = state().projects.find((x: any) => x.id === record.project_id);
    if (!p || !canDemoUserAccessProject((req as any).demo.session, p)) return send(res, { error: "Cash Advance not found", demo: true }, 404);
    const user = (req as any).user, decision = String(req.body?.decision || "");
    if (user.role !== "finance" || user.id === record.requestor_id) return send(res, { error: "Independent Finance reviewer required", code: "DEMO_CASH_ADVANCE_MAKER_CHECKER", demo: true }, 403);
    if (!["approved","rejected"].includes(decision)) return send(res, { error: "Decision must be approved or rejected", demo: true }, 400);
    if (record.approval_status !== "pending") return send(res, { error: "Cash Advance is no longer pending", code: "DEMO_CASH_ADVANCE_STATE_CONFLICT", demo: true }, 409);
    record.approval_status = decision; record.decided_by = user.id; record.decided_at = now(); record.updated_at = now();
    audit("cash_advance_decided", req, p.id, record, { decision }); touchDemoState();
    return send(res, { cashAdvance: record, demo: true });
  });

  // Funder shares expose only completed synthetic report artifacts explicitly shared by PM.
  app.get("/api/v1/projects/:projectId/funder/report-shares", (req, res) => {
    const p = project(req, res, "buyer.visibility.manage"); if (!p) return;
    return send(res, { shares: rows("funderReportShares").filter((x: any) => x.project_id === p.id), demo: true });
  });
  app.get("/api/v1/funder/shared-reports", (req, res) => {
    const user = (req as any).user;
    if (!demoRequireAnyPermission(req, res, ["funder.view"])) return;
    const projectId = typeof req.query.projectId === "string" ? req.query.projectId : "";
    const allowed = state().projects.filter((p: any) => canDemoUserAccessProject((req as any).demo.session, p) && (!projectId || p.id === projectId));
    const ids = new Set(allowed.map((p: any) => p.id));
    const shares = rows("funderReportShares").filter((x: any) => ids.has(x.project_id) && x.funder_user_id === user.id && !x.revoked_at);
    const reports = shares.map((share: any) => {
      const run = rows("reportRuns").find((x: any) => x.id === share.report_run_id && x.status === "completed");
      return run ? { ...run, sharedAt: share.shared_at, shareId: share.id } : null;
    }).filter(Boolean);
    return send(res, { reports, demo: true, readOnly: true });
  });
  app.post("/api/v1/projects/:projectId/funder/report-shares", (req, res) => {
    const p = project(req, res, "buyer.visibility.manage"); if (!p) return;
    const b = req.body || {};
    const report = rows("reportRuns").find((x: any) => x.id === b.reportRunId && x.project_id === p.id && x.status === "completed" && x.fileReference);
    if (!report) return send(res, { error: "Only completed reports with an artifact may be shared", code: "DEMO_REPORT_NOT_SHAREABLE", demo: true }, 409);
    const funder = listDemoUsers().find((x: any) => x.id === b.funderUserId && x.role === "funder" && x.isActive);
    if (!funder || !(p.assigned_user_ids || []).includes(funder.id) || !canDemoUserAccessProject((req as any).demo.session, p)) return send(res, { error: "Active Project Funder assignment required", code: "DEMO_FUNDER_ASSIGNMENT_REQUIRED", demo: true }, 400);
    const prior = rows("funderReportShares").find((x: any) => x.project_id === p.id && x.report_run_id === report.id && x.funder_user_id === funder.id && !x.revoked_at);
    if (prior) return send(res, { share: prior, replay: true, demo: true });
    const share = { id: "SD-FUNDER-SHARE-" + String(rows("funderReportShares").length + 1).padStart(3, "0"), project_id: p.id, report_run_id: report.id, funder_user_id: funder.id, shared_by: (req as any).user.id, shared_at: now(), revoked_at: null, simulation_only: true, demo: true };
    rows("funderReportShares").unshift(share); audit("funder_report_shared", req, p.id, share); touchDemoState();
    return send(res, { share, demo: true }, 201);
  });
  app.patch("/api/v1/projects/:projectId/funder/report-shares/:id/revoke", (req, res) => {
    const p = project(req, res, "buyer.visibility.manage"); if (!p) return;
    const share = rows("funderReportShares").find((x: any) => x.id === req.params.id && x.project_id === p.id);
    if (!share) return send(res, { error: "Funder report share not found", demo: true }, 404);
    const reason = String(req.body?.reason || "").trim();
    if (reason.length < 5) return send(res, { error: "A revocation reason of at least 5 characters is required", demo: true }, 400);
    if (share.revoked_at) return send(res, { share, replay: true, demo: true });
    share.revoked_at = now(); share.revoked_by = (req as any).user.id; share.revocation_reason = reason;
    audit("funder_report_share_revoked", req, p.id, share, { reason }); touchDemoState();
    return send(res, { share, demo: true });
  });

  // Canonical role activation alias used by the Project Roles UI.
  app.post("/api/v1/projects/:id/role-templates/:roleCode/activate", (req, res) => {
    const p = project(req, res, "project.roles.manage"); if (!p) return;
    const code = String(req.params.roleCode || "");
    if (!code || code === "pm") return send(res, { error: "PM is assigned only through Admin appointment", code: "DEMO_PM_APPOINTMENT_REQUIRED", demo: true }, 409);
    const canonical = rows("canonicalRoles").find((x: any) => x.code === code) || null;
    const allowed = ["field_manager","qc_officer","document_officer","warehouse_manager","warehouse_officer","transport_manager","dispatcher","transporter","driver","checker","finance","buyer","supplier","funder","pks_site_manager","production_manager","packing_supervisor","qa_manager","laboratory_officer","hse_officer","shipping_agent","master_of_loading"];
    if (!allowed.includes(code)) return send(res, { error: "Only canonical role templates may be activated", code: "DEMO_ROLE_TEMPLATE_INVALID", demo: true }, 400);
    const existing = rows("projectRoles").find((x: any) => x.project_id === p.id && x.role_code === code && x.is_active);
    if (existing) return send(res, { role: existing, replay: true, demo: true });
    const role = { id: nextDemoId("PROJECT-ROLE"), project_id: p.id, role_code: code, name: canonical?.label || code, is_active: true, created_at: now(), created_by: (req as any).user.id, demo: true };
    rows("projectRoles").unshift(role); audit("project_role_template_activated", req, p.id, role); touchDemoState();
    return send(res, { role, demo: true }, 201);
  });
}
