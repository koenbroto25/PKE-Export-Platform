export type Sd176ModuleData = Record<string, any>;

const SD176_MODULE_KEYS = [
  "identity_governance", "project_governance", "buyer_commercial", "supplier_facility",
  "product_quality", "procurement", "production", "inventory_warehouse", "transport",
  "port_logistics", "maritime_ais", "loading", "shipment", "export_documents",
  "regulatory_compliance", "finance_budget", "fx_management", "accounting",
  "reporting_dashboard", "ai_knowledge", "workflow_audit_notifications",
  "storage_evidence", "settlement",
] as const;

export interface Sd176ManualTrialPayload {
  sourceScenario: "SD-176-ALL-MODULES";
  projectId: "DEMO-PROJECT-0001";
  moduleData: Sd176ModuleData;
  supplier: { pksId: string; supplierId: string; capacityMt: number };
  port: { portId: string; terminalId: string };
  inventory: { lotId: string; availableMt: number; reservedMt: number };
  transport: { tripId: string; plannedMt: number };
  shipment: { shipmentId: string; allocatedMt: number; shippedMt: number };
  loading: { ticketId: string; plannedMt: number; acceptedMt: number };
  fx: { rate: number; exposureAmount: number };
  accounting: { debit: number; credit: number; reference: string };
  documents: { requirementId: string; fileName: string };
  regulatory: { sourceId: string; assessmentId: string };
  workflow: { id: string };
}

function requireSdId(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.startsWith("SD-")) {
    throw new Error(`SD-176 payload rejected: ${label} must use the SD- synthetic identifier prefix.`);
  }
  return value;
}
function requirePositiveNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new Error(`SD-176 payload rejected: ${label} must be a positive finite number.`);
  }
  return value;
}
function requireNonNegativeNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new Error(`SD-176 payload rejected: ${label} must be a non-negative finite number.`);
  }
  return value;
}

/** Validate the complete 23-domain SD-176 payload before projecting any part into Manual Trial. */
function validateAllModules(data: Sd176ModuleData): void {
  const keys = Object.keys(data || {}).sort();
  const expected = [...SD176_MODULE_KEYS].sort();
  if (JSON.stringify(keys) !== JSON.stringify(expected)) {
    throw new Error("SD-176 payload rejected: the 23-module domain set is incomplete or contains an unknown module.");
  }
  const isSdIdentifier = (value: string) => value.startsWith("SD-");
  const inspect = (value: any, path = "", key = ""): void => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => inspect(item, `${path}[${index}]`, key));
      return;
    }
    if (value && typeof value === "object") {
      Object.entries(value).forEach(([childKey, child]) => inspect(child, path ? `${path}.${childKey}` : childKey, childKey));
      return;
    }
    if (typeof value === "string" && /(^id$|_id$|_ids$|_key$|_code$|_object_key$)/i.test(key) && !isSdIdentifier(value)) {
      throw new Error(`SD-176 payload rejected: ${path} is not an SD- synthetic identifier.`);
    }
  };
  inspect(data);

  const requiredIds: Array<[unknown, string]> = [
    [data.identity_governance.appointment?.id, "identity_governance.appointment.id"],
    [data.identity_governance.ownership?.id, "identity_governance.ownership.id"],
    [data.project_governance.project_id, "project_governance.project_id"],
    [data.buyer_commercial.buyer_id, "buyer_commercial.buyer_id"],
    [data.supplier_facility.pks_id, "supplier_facility.pks_id"],
    [data.product_quality.sample_id, "product_quality.sample_id"],
    [data.procurement.purchase_order_id, "procurement.purchase_order_id"],
    [data.production.production_batch_id, "production.production_batch_id"],
    [data.inventory_warehouse.lot_id, "inventory_warehouse.lot_id"],
    [data.transport.trip_id, "transport.trip_id"],
    [data.port_logistics.port_id, "port_logistics.port_id"],
    [data.maritime_ais.vessel_id, "maritime_ais.vessel_id"],
    [data.loading.ticket_id, "loading.ticket_id"],
    [data.shipment.shipment_id, "shipment.shipment_id"],
    [data.export_documents.requirement_set_id, "export_documents.requirement_set_id"],
    [data.regulatory_compliance.assessment_id, "regulatory_compliance.assessment_id"],
    [data.finance_budget.cost_obligation_id, "finance_budget.cost_obligation_id"],
    [data.fx_management.fx_rate_id, "fx_management.fx_rate_id"],
    [data.accounting.journal_entry_id, "accounting.journal_entry_id"],
    [data.reporting_dashboard.kpi_snapshot_id, "reporting_dashboard.kpi_snapshot_id"],
    [data.ai_knowledge.ai_run_id, "ai_knowledge.ai_run_id"],
    [data.workflow_audit_notifications.workflow_id, "workflow_audit_notifications.workflow_id"],
    [data.storage_evidence.object_key, "storage_evidence.object_key"],
    [data.settlement.settlement_checklist_id, "settlement.settlement_checklist_id"],
  ];
  for (const [value, label] of requiredIds) requireSdId(value, label);

  const identity = data.identity_governance;
  if (identity.appointment.status !== "active" ||
      identity.appointment.pm_user_id !== identity.ownership.pm_user_id ||
      identity.ownership.project_id !== data.project_governance.project_id ||
      identity.buyer_mapping.buyer_id !== data.buyer_commercial.buyer_id ||
      identity.visibility_grant.buyer_id !== data.buyer_commercial.buyer_id ||
      identity.visibility_grant.project_id !== data.project_governance.project_id ||
      data.project_governance.created_after_pm_appointment !== true) {
    throw new Error("SD-176 payload rejected: PM appointment, Project ownership, Buyer mapping, or visibility grant is inconsistent.");
  }
  if (data.buyer_commercial.project_id !== data.project_governance.project_id ||
      data.supplier_facility.project_id !== data.project_governance.project_id ||
      data.procurement.project_id !== data.project_governance.project_id ||
      data.production.project_id !== data.project_governance.project_id ||
      data.inventory_warehouse.project_id !== data.project_governance.project_id ||
      data.transport.project_id !== data.project_governance.project_id ||
      data.shipment.project_id !== data.project_governance.project_id) {
    throw new Error("SD-176 payload rejected: cross-module Project references do not match.");
  }
  if (data.procurement.supplier_id !== data.supplier_facility.supplier_id ||
      data.procurement.quantity_mt !== data.buyer_commercial.quantity_mt ||
      data.supplier_facility.available_capacity_mt < data.procurement.quantity_mt) {
    throw new Error("SD-176 payload rejected: Buyer quantity, procurement quantity, or supplier capacity is inconsistent.");
  }

  const productionPlanned = requirePositiveNumber(data.production.planned_mt, "production.planned_mt");
  const productionActual = requirePositiveNumber(data.production.actual_mt, "production.actual_mt");
  const inventoryAvailable = requirePositiveNumber(data.inventory_warehouse.available_mt, "inventory_warehouse.available_mt");
  const inventoryReserved = requirePositiveNumber(data.inventory_warehouse.reserved_mt, "inventory_warehouse.reserved_mt");
  const loadingPlanned = requirePositiveNumber(data.loading.planned_mt, "loading.planned_mt");
  const loadingAccepted = requirePositiveNumber(data.loading.accepted_mt, "loading.accepted_mt");
  const allocated = requirePositiveNumber(data.shipment.allocated_mt, "shipment.allocated_mt");
  const shipped = requirePositiveNumber(data.shipment.shipped_mt, "shipment.shipped_mt");
  const settled = requirePositiveNumber(data.settlement.reconciled_mt, "settlement.reconciled_mt");
  const reportTarget = requirePositiveNumber(data.reporting_dashboard.target_mt, "reporting_dashboard.target_mt");
  const reportProduced = requirePositiveNumber(data.reporting_dashboard.produced_mt, "reporting_dashboard.produced_mt");
  const reportAccepted = requirePositiveNumber(data.reporting_dashboard.accepted_mt, "reporting_dashboard.accepted_mt");
  if (productionActual > productionPlanned || productionActual !== reportProduced ||
      inventoryAvailable > productionActual || inventoryReserved > inventoryAvailable ||
      loadingAccepted > loadingPlanned || allocated !== loadingAccepted ||
      shipped !== loadingAccepted || settled !== shipped || reportAccepted !== shipped ||
      reportTarget !== data.buyer_commercial.quantity_mt ||
      data.production.variance_mt !== productionPlanned - productionActual) {
    throw new Error("SD-176 payload rejected: production, inventory, loading, shipment, settlement, or dashboard quantity chain is inconsistent.");
  }
  requireNonNegativeNumber(data.product_quality.moisture_pct, "product_quality.moisture_pct");
  requireNonNegativeNumber(data.product_quality.impurity_pct, "product_quality.impurity_pct");
  requirePositiveNumber(data.fx_management.rate, "fx_management.rate");
  requirePositiveNumber(data.fx_management.exposure_amount, "fx_management.exposure_amount");
  requirePositiveNumber(data.accounting.debit_total, "accounting.debit_total");
  requirePositiveNumber(data.accounting.credit_total, "accounting.credit_total");
  requireNonNegativeNumber(data.reporting_dashboard.blocker_count, "reporting_dashboard.blocker_count");
  if (data.accounting.balanced !== true || data.accounting.debit_total !== data.accounting.credit_total ||
      data.storage_evidence.object_exists !== false || data.storage_evidence.sha256_verified !== false ||
      data.maritime_ais.provider_state !== "unavailable_simulated" ||
      data.maritime_ais.position_verification !== "unverified" ||
      data.port_logistics.suitability !== "unverified" ||
      data.product_quality.verification_status !== "unverified" ||
      data.regulatory_compliance.legal_signoff !== false ||
      data.ai_knowledge.auto_approval !== false ||
      data.settlement.payment_execution !== false ||
      data.finance_budget.payment_execution !== "out_of_scope") {
    throw new Error("SD-176 payload rejected: simulation-only evidence or no-payment safety invariant failed.");
  }
}

/** Converts only the approved persisted SD-176 catalog payload into isolated Manual Trial request data. */
export function mapSd176ScenarioToManualTrial(scenario: {
  scenario_code: string;
  project_id: string;
  simulation_only: boolean;
  scenario_status: string;
  assumptions: Record<string, any>;
}): Sd176ManualTrialPayload {
  if (scenario.scenario_code !== "SD-176-ALL-MODULES" ||
      scenario.project_id !== "d0000000-0000-4000-8000-000000000002" ||
      scenario.simulation_only !== true ||
      scenario.scenario_status !== "simulation" ||
      scenario.assumptions?.simulation_only !== true ||
      scenario.assumptions?.operational_approval !== false) {
    throw new Error("SD-176 payload rejected: source record is not the approved simulation-only scenario.");
  }

  const data: Sd176ModuleData = scenario.assumptions.module_data;
  const guards = scenario.assumptions.safety_guards;
  const coverage: string[] = scenario.assumptions.module_coverage;
  const backtestCases: any[] = scenario.assumptions.backtest_cases;
  if (!Array.isArray(coverage) || coverage.length !== 23 ||
      new Set(coverage).size !== 23 || coverage.some((key) => !Object.prototype.hasOwnProperty.call(data || {}, key))) {
    throw new Error("SD-176 payload rejected: module coverage must contain 23 unique, present domain groups.");
  }
  if (!Array.isArray(backtestCases) || backtestCases.length !== 20 ||
      new Set(backtestCases.map((item) => item?.id)).size !== 20 ||
      backtestCases.some((item) => typeof item?.id !== "string" || !/^SD-CASE-\\d{3}$/.test(item.id) ||
        !["complete", "blocked", "incomplete", "conflict", "review"].includes(item.expected))) {
    throw new Error("SD-176 payload rejected: 20 unique SD-CASE records with recognized expected outcomes are required.");
  }
  if (!guards || guards.no_payment_execution !== true ||
      guards.no_real_auth_identity !== true || guards.no_live_provider_claims !== true ||
      guards.no_operational_approval !== true || guards.no_real_document_claims !== true ||
      data?.settlement?.payment_execution !== false ||
      data?.finance_budget?.payment_execution !== "out_of_scope") {
    throw new Error("SD-176 payload rejected: simulation safety guards or no-payment policy failed.");
  }
  validateAllModules(data);

  const payload: Sd176ManualTrialPayload = {
    sourceScenario: "SD-176-ALL-MODULES",
    projectId: "DEMO-PROJECT-0001",
    moduleData: data,
    supplier: {
      pksId: requireSdId(data.supplier_facility.pks_id, "supplier_facility.pks_id"),
      supplierId: requireSdId(data.supplier_facility.supplier_id, "supplier_facility.supplier_id"),
      capacityMt: requirePositiveNumber(data.supplier_facility.available_capacity_mt, "supplier_facility.available_capacity_mt"),
    },
    port: {
      portId: requireSdId(data.port_logistics.port_id, "port_logistics.port_id"),
      terminalId: requireSdId(data.port_logistics.terminal_id, "port_logistics.terminal_id"),
    },
    inventory: {
      lotId: requireSdId(data.inventory_warehouse.lot_id, "inventory_warehouse.lot_id"),
      availableMt: requirePositiveNumber(data.inventory_warehouse.available_mt, "inventory_warehouse.available_mt"),
      reservedMt: requirePositiveNumber(data.inventory_warehouse.reserved_mt, "inventory_warehouse.reserved_mt"),
    },
    transport: {
      tripId: requireSdId(data.transport.trip_id, "transport.trip_id"),
      plannedMt: requirePositiveNumber(data.loading.planned_mt, "loading.planned_mt"),
    },
    shipment: {
      shipmentId: requireSdId(data.shipment.shipment_id, "shipment.shipment_id"),
      allocatedMt: requirePositiveNumber(data.shipment.allocated_mt, "shipment.allocated_mt"),
      shippedMt: requirePositiveNumber(data.shipment.shipped_mt, "shipment.shipped_mt"),
    },
    loading: {
      ticketId: requireSdId(data.loading.ticket_id, "loading.ticket_id"),
      plannedMt: requirePositiveNumber(data.loading.planned_mt, "loading.planned_mt"),
      acceptedMt: requirePositiveNumber(data.loading.accepted_mt, "loading.accepted_mt"),
    },
    fx: {
      rate: requirePositiveNumber(data.fx_management.rate, "fx_management.rate"),
      exposureAmount: requirePositiveNumber(data.fx_management.exposure_amount, "fx_management.exposure_amount"),
    },
    accounting: {
      debit: requirePositiveNumber(data.accounting.debit_total, "accounting.debit_total"),
      credit: requirePositiveNumber(data.accounting.credit_total, "accounting.credit_total"),
      reference: requireSdId(data.accounting.journal_entry_id, "accounting.journal_entry_id"),
    },
    documents: {
      requirementId: requireSdId(data.export_documents.requirement_set_id, "export_documents.requirement_set_id"),
      fileName: "SD-COA-001.pdf",
    },
    regulatory: {
      sourceId: requireSdId(data.regulatory_compliance.source_id, "regulatory_compliance.source_id"),
      assessmentId: requireSdId(data.regulatory_compliance.assessment_id, "regulatory_compliance.assessment_id"),
    },
    workflow: {
      id: requireSdId(data.workflow_audit_notifications.workflow_id, "workflow_audit_notifications.workflow_id"),
    },
  };

  return payload;
}
