export type Sd176Outcome = "complete" | "blocked" | "incomplete" | "conflict" | "review";
export interface Sd176BacktestCase {
  id: string;
  name: string;
  faults: string[];
  expected: Sd176Outcome;
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

/** The 20 deterministic failure modes persisted with SD-176-ALL-MODULES. */
export const SD176_BACKTEST_CASES: Sd176BacktestCase[] = [
  { id:"SD-CASE-001", name:"Full synthetic lifecycle", faults:[], expected:"complete" },
  { id:"SD-CASE-002", name:"PM appointment missing", faults:["PM_NOT_APPOINTED"], expected:"blocked" },
  { id:"SD-CASE-003", name:"Buyer identity not mapped", faults:["BUYER_MAPPING_MISSING"], expected:"blocked" },
  { id:"SD-CASE-004", name:"Supplier capacity shortage", faults:["SUPPLY_CAPACITY_SHORTAGE"], expected:"blocked" },
  { id:"SD-CASE-005", name:"QC hold", faults:["QUALITY_HOLD"], expected:"blocked" },
  { id:"SD-CASE-006", name:"Inventory shortfall", faults:["INVENTORY_SHORTAGE"], expected:"incomplete" },
  { id:"SD-CASE-007", name:"PKS-port suitability unverified", faults:["PORT_UNVERIFIED"], expected:"blocked" },
  { id:"SD-CASE-008", name:"AIS provider unavailable", faults:["AIS_UNAVAILABLE"], expected:"incomplete" },
  { id:"SD-CASE-009", name:"Loading quantity mismatch", faults:["LOADING_QUANTITY_MISMATCH"], expected:"conflict" },
  { id:"SD-CASE-010", name:"Export document missing", faults:["DOCUMENT_GAP"], expected:"incomplete" },
  { id:"SD-CASE-011", name:"Regulatory assessment unverified", faults:["REGULATORY_UNVERIFIED"], expected:"blocked" },
  { id:"SD-CASE-012", name:"FX exposure outside tolerance", faults:["FX_VARIANCE"], expected:"review" },
  { id:"SD-CASE-013", name:"Unbalanced journal", faults:["JOURNAL_UNBALANCED"], expected:"blocked" },
  { id:"SD-CASE-014", name:"Storage object missing", faults:["DOCUMENT_STORAGE_MISSING"], expected:"incomplete" },
  { id:"SD-CASE-015", name:"Settlement pending", faults:["SETTLEMENT_PENDING"], expected:"incomplete" },
  { id:"SD-CASE-016", name:"Cross-Project reference tampering", faults:["CROSS_PROJECT_REFERENCE"], expected:"blocked" },
  { id:"SD-CASE-017", name:"Duplicate idempotency key", faults:["IDEMPOTENCY_CONFLICT"], expected:"conflict" },
  { id:"SD-CASE-018", name:"Unauthorized role access", faults:["ROLE_SCOPE_VIOLATION"], expected:"blocked" },
  { id:"SD-CASE-019", name:"Negative quantity injection", faults:["NEGATIVE_QUANTITY"], expected:"blocked" },
  { id:"SD-CASE-020", name:"Recovered upstream QC requires downstream revalidation", faults:["DOWNSTREAM_REVALIDATION_REQUIRED"], expected:"incomplete" },
];

function readySimulationBaseline(source: Record<string, any>) {
  const d = clone(source);
  // These are simulated provider/evidence states for the fault-free acceptance case.
  // They do not assert real AIS, legal sign-off, private storage, or bank execution.
  d.port_logistics.suitability = "suitable_simulated";
  d.maritime_ais.provider_state = "mock_provider_available";
  d.maritime_ais.position_verification = "simulated_verified";
  d.product_quality.verification_status = "simulation_pass";
  d.regulatory_compliance.assessment_status = "simulation_verified";
  d.storage_evidence.object_exists = true;
  d.storage_evidence.sha256_verified = true;
  d.settlement.settlement_status = "reconciled";
  d.ai_knowledge.grounding_status = "synthetic_verified";
  d.reporting_dashboard.blocker_count = 0;
  return d;
}

function applyFault(d: Record<string, any>, fault: string) {
  switch (fault) {
    case "PM_NOT_APPOINTED": d.identity_governance.appointment.status = "revoked"; break;
    case "BUYER_MAPPING_MISSING": d.identity_governance.buyer_mapping.buyer_id = "SD-BUYER-MISSING"; break;
    case "SUPPLY_CAPACITY_SHORTAGE": d.supplier_facility.available_capacity_mt = d.procurement.quantity_mt - 1; break;
    case "QUALITY_HOLD": d.product_quality.verification_status = "hold"; break;
    case "INVENTORY_SHORTAGE": d.inventory_warehouse.available_mt = 1000; break;
    case "PORT_UNVERIFIED": d.port_logistics.suitability = "unverified"; break;
    case "AIS_UNAVAILABLE": d.maritime_ais.provider_state = "unavailable_simulated"; break;
    case "LOADING_QUANTITY_MISMATCH": d.loading.accepted_mt -= 85; break;
    case "DOCUMENT_GAP": d.export_documents.document_ids.pop(); break;
    case "REGULATORY_UNVERIFIED": d.regulatory_compliance.assessment_status = "simulation_unverified"; break;
    case "FX_VARIANCE": d.fx_management.rate = 18000; break;
    case "JOURNAL_UNBALANCED": d.accounting.credit_total -= 1; d.accounting.balanced = false; break;
    case "DOCUMENT_STORAGE_MISSING": d.storage_evidence.object_exists = false; d.storage_evidence.sha256_verified = false; break;
    case "SETTLEMENT_PENDING": d.settlement.settlement_status = "pending"; break;
    case "CROSS_PROJECT_REFERENCE": d.transport.project_id = "SD-OTHER-PROJECT"; break;
    case "IDEMPOTENCY_CONFLICT": d.project_governance.idempotency_conflict = true; break;
    case "ROLE_SCOPE_VIOLATION": d.identity_governance.visibility_grant.project_id = "SD-OTHER-PROJECT"; break;
    case "NEGATIVE_QUANTITY": d.production.actual_mt = -1; break;
    case "DOWNSTREAM_REVALIDATION_REQUIRED":
      d.workflow_audit_notifications.downstream_revalidation_required = true;
      d.settlement.settlement_status = "pending";
      break;
    default: throw new Error("Unknown SD-176 backtest fault: " + fault);
  }
}

export function evaluateSd176Scenario(data: Record<string, any>): Sd176Outcome {
  const projectId = data.project_governance.project_id;
  if (data.production.actual_mt <= 0 || data.procurement.quantity_mt <= 0 ||
      data.inventory_warehouse.available_mt <= 0 || data.shipment.shipped_mt <= 0) return "blocked";
  if (data.identity_governance.appointment.status !== "active" ||
      data.project_governance.created_after_pm_appointment !== true ||
      data.identity_governance.ownership.pm_user_id !== data.identity_governance.appointment.pm_user_id) return "blocked";
  if (data.identity_governance.buyer_mapping.buyer_id !== data.buyer_commercial.buyer_id ||
      data.identity_governance.visibility_grant.buyer_id !== data.buyer_commercial.buyer_id ||
      data.identity_governance.visibility_grant.project_id !== projectId) return "blocked";
  if (data.procurement.supplier_id !== data.supplier_facility.supplier_id ||
      data.supplier_facility.available_capacity_mt < data.procurement.quantity_mt ||
      data.procurement.approval_state !== "simulation_only") return "blocked";
  if (!data.supplier_facility.pks_id || !data.port_logistics.port_id || !data.port_logistics.terminal_id) return "blocked";
  if (data.product_quality.verification_status !== "simulation_pass" ||
      Number(data.product_quality.moisture_pct) > 10 || Number(data.product_quality.impurity_pct) > 5) return "blocked";
  if (data.port_logistics.suitability !== "suitable_simulated") return "blocked";
  if (data.regulatory_compliance.assessment_status !== "simulation_verified") return "blocked";
  if (data.accounting.balanced !== true || data.accounting.debit_total !== data.accounting.credit_total) return "blocked";
  if ([data.buyer_commercial, data.supplier_facility, data.procurement, data.production,
       data.inventory_warehouse, data.transport, data.shipment].some(x => x.project_id !== projectId)) return "blocked";
  if (data.identity_governance.ownership.project_id !== projectId) return "blocked";
  if (data.project_governance.idempotency_conflict === true) return "conflict";
  if (data.loading.accepted_mt !== data.shipment.allocated_mt ||
      data.loading.accepted_mt !== data.shipment.shipped_mt ||
      data.loading.accepted_mt > data.loading.planned_mt) return "conflict";
  if (Math.abs(data.fx_management.rate - 15800) / 15800 > 0.05) return "review";
  if (data.inventory_warehouse.reserved_mt > data.inventory_warehouse.available_mt ||
      data.inventory_warehouse.available_mt < data.production.actual_mt) return "incomplete";
  if (!data.transport.trip_id || !data.transport.driver_id || !data.transport.vehicle_id) return "incomplete";
  if (data.maritime_ais.provider_state !== "mock_provider_available" ||
      data.maritime_ais.position_verification !== "simulated_verified") return "incomplete";
  if (!Array.isArray(data.export_documents.document_ids) || data.export_documents.document_ids.length < 5 ||
      !data.export_documents.requirement_set_id) return "incomplete";
  if (data.storage_evidence.object_exists !== true || data.storage_evidence.sha256_verified !== true) return "incomplete";
  if (data.settlement.settlement_status !== "reconciled" ||
      data.workflow_audit_notifications.downstream_revalidation_required === true) return "incomplete";
  if (data.reporting_dashboard.target_mt !== data.buyer_commercial.quantity_mt ||
      data.reporting_dashboard.produced_mt !== data.production.actual_mt ||
      data.reporting_dashboard.accepted_mt !== data.shipment.shipped_mt ||
      Number(data.reporting_dashboard.blocker_count) > 0) return "incomplete";
  if (!data.workflow_audit_notifications.workflow_id ||
      data.ai_knowledge.grounding_status !== "synthetic_verified") return "review";
  if (data.settlement.payment_execution !== false ||
      data.finance_budget.payment_execution !== "out_of_scope" ||
      data.ai_knowledge.auto_approval !== false) return "blocked";
  return "complete";
}

export function runSd176Backtest(source: Record<string, any>, cases: Sd176BacktestCase[] = SD176_BACKTEST_CASES) {
  const results = cases.map(testCase => {
    const scenario = readySimulationBaseline(source);
    for (const fault of testCase.faults) applyFault(scenario, fault);
    const actual = evaluateSd176Scenario(scenario);
    return { id: testCase.id, expected: testCase.expected, actual, passed: actual === testCase.expected };
  });
  return {
    results,
    summary: {
      total: results.length,
      passed: results.filter(x => x.passed).length,
      failed: results.filter(x => !x.passed).length,
    },
  };
}
