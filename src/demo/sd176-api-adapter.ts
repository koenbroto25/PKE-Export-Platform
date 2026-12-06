export type Sd176ModuleData = Record<string, any>;

export interface Sd176ManualTrialPayload {
  sourceScenario: "SD-176-ALL-MODULES";
  projectId: "DEMO-PROJECT-0001";
  supplier: { pksId: string; supplierId: string; capacityMt: number };
  port: { portId: string; terminalId: string };
  inventory: { lotId: string; availableMt: number; reservedMt: number };
  transport: { tripId: string; plannedMt: number };
  shipment: { shipmentId: string; allocatedMt: number; shippedMt: number };
  loading: { ticketId: string; acceptedMt: number };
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

/** Converts only the persisted SD-176 catalog payload into isolated Manual Trial request data. */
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
  if (!data || Object.keys(data).length !== 23 ||
      !Array.isArray(coverage) || coverage.length !== 23 ||
      new Set(coverage).size !== 23 || coverage.some((key) => !Object.prototype.hasOwnProperty.call(data, key)) ||
      !Array.isArray(backtestCases) || backtestCases.length !== 20 ||
      backtestCases.some((item) => typeof item?.id !== "string" || !/^SD-CASE-\d{3}$/.test(item.id)) ||
      !guards || guards.no_payment_execution !== true ||
      guards.no_real_auth_identity !== true ||
      guards.no_live_provider_claims !== true ||
      guards.no_operational_approval !== true ||
      guards.no_real_document_claims !== true ||
      data.settlement?.payment_execution !== false ||
      data.finance_budget?.payment_execution !== "out_of_scope") {
    throw new Error("SD-176 payload rejected: module coverage or safety guard validation failed.");
  }

  const identifierValues: string[] = [];
  const inspectIdentifiers = (value: any, key = "") => {
    if (Array.isArray(value)) return value.forEach((item) => inspectIdentifiers(item, key));
    if (value && typeof value === "object") return Object.entries(value).forEach(([childKey, child]) => inspectIdentifiers(child, childKey));
    if (typeof value === "string" && /(^id$|_id$|_ids$|_key$|_code$|_object_key$)/i.test(key)) identifierValues.push(value);
  };
  inspectIdentifiers(data);
  if (identifierValues.length < 10 || identifierValues.some((value) => !value.startsWith("SD-"))) {
    throw new Error("SD-176 payload rejected: one or more module identifiers are missing the SD- synthetic prefix.");
  }

  const payload: Sd176ManualTrialPayload = {
    sourceScenario: "SD-176-ALL-MODULES",
    projectId: "DEMO-PROJECT-0001",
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
      plannedMt: requirePositiveNumber(data.loading.accepted_mt, "loading.accepted_mt"),
    },
    shipment: {
      shipmentId: requireSdId(data.shipment.shipment_id, "shipment.shipment_id"),
      allocatedMt: requirePositiveNumber(data.shipment.allocated_mt, "shipment.allocated_mt"),
      shippedMt: requirePositiveNumber(data.shipment.shipped_mt, "shipment.shipped_mt"),
    },
    loading: {
      ticketId: requireSdId(data.loading.ticket_id, "loading.ticket_id"),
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

  if (payload.shipment.allocatedMt !== payload.loading.acceptedMt ||
      payload.shipment.shippedMt !== payload.loading.acceptedMt ||
      payload.accounting.debit !== payload.accounting.credit) {
    throw new Error("SD-176 payload rejected: quantity-chain or accounting-balance invariant failed.");
  }
  return payload;
}
