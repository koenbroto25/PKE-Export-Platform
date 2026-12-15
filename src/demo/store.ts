import crypto from "node:crypto";
import { CANONICAL_ROLE_TEMPLATES, getCanonicalRoleTemplate } from "../role-catalogue.ts";

export type CanonicalDemoRole = typeof CANONICAL_ROLE_TEMPLATES[number]["code"];
export type DemoRole = CanonicalDemoRole | "admin" | "warehouse" | "pm_secondary";
type DemoPersona = { id: string; email: string; name: string; role: DemoRole; isActive: boolean; buyerId?: string; supplierId?: string };
export type DemoSession = {
  token: string;
  userId: string;
  email: string;
  name: string;
  role: DemoRole;
  personaKey: string;
  isAdmin: boolean;
  issuedAt: string;
};

type StoredState = {
  version: 1;
  updatedAt: string;
  seededAt: string;
  users: Record<string, DemoPersona>;
  projects: any[];
  contractPrograms: any[];
  cyclePolicies: any[];
  contracts: any[];
  buyers: any[];
  suppliers: any[];
  workflowDefinitions: any[];
  notifications: any[];
  workItems: any[];
  workItemEvents: any[];
  fieldCaptureSubmissions: any[];
  truckTrips: any[];
  trackingEvents: any[];
  warehouseReceipts: any[];
  quantityReconciliations: any[];
  exportDocuments: any[];
  documentRequirements: any[];
  reportRuns: any[];
  funderReportShares: any[];
  trainingRuns: any[];
  events: any[];
  pmAppointments: any[];
  projectCreationIdempotency: Record<string,string>;
  nextSeq: number;
};

const DEMO_STORAGE_KEY = "__PKE_DEMO_STATE__";
const DEMO_SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const stateHolder: any = globalThis as any;
const activeDemoSessions = new Map<string, DemoSession>();

function nowIso() { return new Date().toISOString(); }
function uid(prefix: string, n: number) { return `DEMO-${prefix}-${String(n).padStart(4, "0")}`; }

function deterministicSeed(): StoredState {
  const seededAt = "2026-11-14T00:00:00.000Z";
  const users: Record<string, DemoPersona> = {
    admin: { id: "DEMO-USER-0001", email: "admin@demo.pke.local", name: "Simulation Trainer / Admin", role: "admin", isActive: true },
  };
  CANONICAL_ROLE_TEMPLATES.forEach((template, index) => {
    const code = template.code as DemoRole;
    users[code] = { id: uid("USER", index + 2), email: `${code}@demo.pke.local`, name: template.label, role: code, isActive: true, ...(code==="buyer"?{buyerId:"DEMO-BUYER-0001"}:{}), ...(code==="supplier"?{supplierId:"DEMO-SUPPLIER-0001"}:{}),  };
  });
  users.pm_secondary = { id: uid("USER", CANONICAL_ROLE_TEMPLATES.length + 2), email: "pm.secondary@demo.pke.local", name: "Project Manager — Persona 2", role: "pm", isActive: true };
  users.warehouse = { id: uid("USER", CANONICAL_ROLE_TEMPLATES.length + 3), email: "warehouse.legacy@demo.pke.local", name: "Warehouse Legacy Alias", role: "warehouse_manager", isActive: true };
  const buyers = [{ id: "DEMO-BUYER-0001", name: "Demo Buyer Co", code: "DEMOBUY", country_code: "CN", is_active: true, created_at: seededAt, updated_at: seededAt }];
  const suppliers = [{ id: "DEMO-SUPPLIER-0001", name: "Demo PKE Supplier Co", code: "DEMOSUP", country_code: "ID", is_active: true, created_at: seededAt, updated_at: seededAt }];
  const contracts = [{ id: "DEMO-CONTRACT-0001", buyer_id: buyers[0].id, code: "DEMO-CTR-001", name: "Demo Export Contract", start_date: seededAt, end_date: null, is_active: true, created_at: seededAt, updated_at: seededAt }];
  const contractPrograms = [{ id: "DEMO-PROGRAM-0001", name: "Demo Contract Program", buyer_id: buyers[0].id, contract_id: contracts[0].id, settlement_unit: "MT", target_quantity: 1000, cadence: "monthly", generation_mode: "scheduled_draft", description: "Deterministic demo program", is_active: true, created_at: seededAt, updated_at: seededAt }];
  const cyclePolicies = [{ id: "DEMO-CYCLE-0001", contract_program_id: contractPrograms[0].id, cadence: "monthly", target_quantity: 250, generation_mode: "scheduled_draft", is_active: true, created_at: seededAt, updated_at: seededAt }];
  const demoProjectUsers = Object.entries(users).filter(([personaKey]) => !["admin","platform_admin","pm_secondary"].includes(personaKey)).map(([,u]) => u.id);
  demoProjectUsers.push(users.pm.id, users.admin.id);
  const projects = [{ id: "DEMO-PROJECT-0001", contract_program_id: contractPrograms[0].id, buyer_id: buyers[0].id, contract_id: contracts[0].id, name: "Demo PKE Export Project", description: "In-memory demo project (not persisted to Neon)", status: "active", settlement_unit: "MT", target_quantity: 250, export_country_code: "CN", is_active: true, pm_user_id: users.pm.id, created_by_user_id: users.pm.id, assigned_user_ids: [...new Set(demoProjectUsers)], supplier_ids:[suppliers[0].id], started_at: seededAt, created_at: seededAt, updated_at: seededAt }];
  const documentRequirements = [
    { id: "DEMO-REQ-0001", project_id: projects[0].id, country_requirement_id: "DEMO-COUNTRY-REQ-0001", country_code: "CN", country_name: "China", document_type_id: "DEMO-DOC-TYPE-0001", document_code: "COO", document_name: "Certificate of Origin", document_category: "compliance", description: "Demo requirement", importing_authority: "Demo Authority", is_required: true, country_mandatory: true, status: "pending", country_status: "verified", override_reason: null, overridden_by: null, effective_from: null, effective_to: null, official_source_url: null, country_notes: "Demo data", created_at: seededAt, updated_at: seededAt },
  ];
  const exportDocuments: any[] = [];
  const truckTrips: any[] = [{ id:"SD-TRIP-001", project_id:projects[0].id, trip_code:"SD-TRIP-001", transporter_user_id:users.transporter.id, driver_user_id:users.driver.id, warehouse_user_id:users.warehouse_manager.id, warehouse_officer_user_id:users.warehouse_officer.id, status:"assigned", vehicle_registration:"KT 1234 DEMO", origin_label:"Demo PKS Site", destination_label:"Demo Warehouse", planned_quantity:25, quantity_unit:"MT", created_at:seededAt, updated_at:seededAt, demo:true }];
  const trackingEvents: any[] = [];
  const warehouseReceipts: any[] = [];
  const workflowDefinitions = [{ id: "DEMO-WF-0001", code: "demo-export-flow", name: "Demo Export Workflow", states: ["draft", "in_review", "approved", "ready"], current_state: "draft", created_at: seededAt }];
  const notifications = [{ id: "DEMO-NOTIF-0001", type: "info", title: "Manual Trial Mode Active", message: "Using deterministic in-memory demo data. No production/Neon writes.", is_read: false, created_at: seededAt }];
  const reportRuns: any[] = [{
    id:"SD-REPORT-RUN-001",project_id:projects[0].id,templateId:"SD-EXPORT-READINESS",
    templateVersion:"1.0",status:"completed",fileReference:"SD-REPORTS/SD-PROJECT-001/SD-REPORT-001.json",
    reportPayload:{scenario:"SD-176-ALL-MODULES",targetQuantityMt:250,acceptedQuantityMt:125,progressPercent:50,simulationOnly:true,financeDetailsExcluded:true},
    generatedAt:seededAt,created_by_user_id:users.platform_admin.id,simulation_only:true,demo:true,
  }];
  const funderReportShares: any[] = [{
    id:"SD-FUNDER-SHARE-001",project_id:projects[0].id,report_run_id:"SD-REPORT-RUN-001",
    funder_user_id:users.funder.id,shared_by:users.platform_admin.id,shared_at:seededAt,
    revoked_by:null,revoked_at:null,revoke_reason:null,simulation_only:true,demo:true,
  }];
  const trainingRuns: any[] = [];
  const workItems = [
    { id:"DEMO-WORK-0001", project_id:projects[0].id, work_item_type:"task", title:"Confirm buyer agreement and commercial basis", description:"Review buyer, target quantity, settlement unit and agreement reference before Project readiness.", priority:"high", owner_role_code:"pm", assignee_user_id:users.pm.id, status:"open", due_at:"2026-11-29T16:00:00.000Z", escalation_level:0, created_by:users.platform_admin.id, created_at:seededAt, updated_at:seededAt, demo:true },
    { id:"DEMO-WORK-0002", project_id:projects[0].id, work_item_type:"task", title:"Review required export document checklist", description:"Confirm requirements and flag missing evidence; do not mark documents verified without evidence.", priority:"normal", owner_role_code:"document_officer", assignee_user_id:users.document_officer.id, status:"acknowledged", due_at:"2026-12-01T16:00:00.000Z", escalation_level:0, acknowledged_at:seededAt, created_by:users.pm.id, created_at:seededAt, updated_at:seededAt, demo:true },
    { id:"DEMO-WORK-0003", project_id:projects[0].id, work_item_type:"exception", title:"Confirm warehouse stock availability and hold status", description:"Stock availability is pending independent warehouse verification.", priority:"high", owner_role_code:"warehouse_manager", assignee_user_id:users.warehouse_manager.id, status:"blocked", block_reason:"Synthetic stock verification pending.", due_at:"2026-11-30T16:00:00.000Z", escalation_level:1, created_by:users.pm.id, created_at:seededAt, updated_at:seededAt, demo:true },
    { id:"DEMO-WORK-0004", project_id:projects[0].id, work_item_type:"follow_up", title:"Capture dispatch readiness evidence", description:"Record field evidence and sync status before the logistics hand-off.", priority:"normal", owner_role_code:"field_manager", assignee_user_id:users.field_manager.id, status:"in_progress", due_at:"2026-12-02T16:00:00.000Z", escalation_level:0, started_at:seededAt, created_by:users.pm.id, created_at:seededAt, updated_at:seededAt, demo:true },
  ];
  const existingTrainingRoleCodes = new Set(workItems.map((item:any)=>item.owner_role_code));
  const canonicalRoleTrainingTasks = CANONICAL_ROLE_TEMPLATES
    .filter((template:any)=>template.scope==="project"&&template.classification==="internal"&&!existingTrainingRoleCodes.has(template.code))
    .map((template:any,index:number)=>{
      const persona=users[template.code];
      if(!persona)return null;
      const taskId=100+index;
      return {
        id:`DEMO-WORK-${String(taskId).padStart(4,"0")}`,project_id:projects[0].id,work_item_type:"task",
        title:`Training task — ${template.label}`,
        description:`Synthetic role exercise: review the assigned Project task, acknowledge it, start work, and submit a short completion note. Restrictions: ${template.restrictions.join(" ")}`,
        priority:"normal",owner_role_code:template.code,assignee_user_id:persona.id,status:"open",due_at:"2026-12-15T16:00:00.000Z",
        escalation_level:0,created_by:users.pm.id,created_at:seededAt,updated_at:seededAt,demo:true,training_seed:true
      };
    }).filter((task:any):task is any=>task!==null);
  workItems.push(...canonicalRoleTrainingTasks);
  const workItemEvents:any[] = workItems.map((item:any,index:number)=>({id:`DEMO-WORK-EVENT-${String(index+1).padStart(4,"0")}`,work_item_id:item.id,project_id:item.project_id,event_type:"seeded",actor_user_id:item.created_by,reason:"Deterministic Manual Trial scenario seed",payload:{status:item.status,ownerRoleCode:item.owner_role_code},occurred_at:seededAt,demo:true}));
  const events = [{ id: "DEMO-EVENT-0001", event_type: "demo_seeded", description: "Demo state initialized", server_timestamp: seededAt }];

  return {
    version: 1,
    updatedAt: seededAt,
    seededAt,
    users,
    projects,
    contractPrograms,
    cyclePolicies,
    contracts,
    buyers,
    suppliers,
    workflowDefinitions,
    notifications,
    workItems,
    workItemEvents,
    fieldCaptureSubmissions: [],
    truckTrips,
    trackingEvents,
    warehouseReceipts,
    quantityReconciliations: [{
      id:"SD-RECON-001", project_id:projects[0].id, loading_operation_id:"SD-LOAD-001",
      accepted_quantity_mt:125, unit:"MT", status:"accepted", evidence_ref:"SD-LOAD-ACCEPT-001",
      created_by_user_id:"SD-USER-LOADING-001", reviewed_by_user_id:"SD-USER-SURVEYOR-001",
      reviewer_is_independent:true, reviewed_at:seededAt, created_at:seededAt,
      simulation_only:true, source:"manual_trial_synthetic", demo:true,
    }],
    exportDocuments,
    documentRequirements,
    reportRuns,
    funderReportShares,
    trainingRuns,
    events,
    pmAppointments: [
      { id: "SD-PM-APPOINTMENT-0001", user_id: users.pm.id, status: "active", is_active: true, appointed_by_user_id: users.platform_admin.id, reason: "Synthetic baseline PM appointment for Manual Trial", appointed_at: seededAt, updated_at: seededAt },
      { id: "SD-PM-APPOINTMENT-0002", user_id: users.pm_secondary.id, status: "active", is_active: true, appointed_by_user_id: users.platform_admin.id, reason: "Synthetic secondary PM appointment for multi-Project backtest", appointed_at: seededAt, updated_at: seededAt },
    ],
    projectCreationIdempotency: {},
    nextSeq: 100,
  };
}

function ensureState(): StoredState {
  if (!stateHolder[DEMO_STORAGE_KEY]) {
    stateHolder[DEMO_STORAGE_KEY] = deterministicSeed();
  }
  return stateHolder[DEMO_STORAGE_KEY] as StoredState;
}

export function getDemoState(): StoredState {
  return ensureState();
}

export function isDemoPmAppointed(userId: string): boolean {
  return ensureState().pmAppointments.some((a:any)=>a.user_id===userId&&a.status==="active"&&a.is_active!==false);
}

export function canDemoUserAccessProject(user: DemoSession, project: any): boolean {
  if (user.isAdmin || user.role === "platform_admin") return true;
  if (user.role === "pm") return isDemoPmAppointed(user.userId) && project.pm_user_id === user.userId;
  if (user.role === "buyer") {
    const persona=ensureState().users[user.personaKey];
    const buyerId=persona?.buyerId;
    if(!buyerId)return false;
    const program=ensureState().contractPrograms.find((x:any)=>x.id===project.contract_program_id);
    const contract=ensureState().contracts.find((x:any)=>x.id===project.contract_id||x.id===program?.contract_id);
    return project.buyer_id===buyerId||program?.buyer_id===buyerId||contract?.buyer_id===buyerId;
  }
  if (user.role === "supplier") {
    const persona=ensureState().users[user.personaKey];
    const supplierId=persona?.supplierId;
    if(!supplierId)return false;
    return (Array.isArray(project.supplier_ids)&&project.supplier_ids.includes(supplierId))||project.supplier_id===supplierId;
  }
  return Array.isArray(project.assigned_user_ids) && project.assigned_user_ids.includes(user.userId);
}

export function visibleDemoProjects(user: DemoSession): any[] {
  return ensureState().projects.filter(project => canDemoUserAccessProject(user, project));
}



export function activeDemoSessionCount(): number {
  return activeDemoSessions.size;
}

export function resetDemoState(): StoredState {
  stateHolder[DEMO_STORAGE_KEY] = deterministicSeed();
  activeDemoSessions.clear();
  return stateHolder[DEMO_STORAGE_KEY] as StoredState;}

export function nextDemoId(prefix: string): string {
  const s = ensureState();
  s.nextSeq += 1;
  s.updatedAt = nowIso();
  // All newly generated Manual Trial business records use the owner's SD- synthetic namespace.
  return `SD-${prefix}-${String(s.nextSeq).padStart(4, "0")}`;
}

export function touchDemoState() {
  const s = ensureState();
  s.updatedAt = nowIso();
}

export function getDemoUserByRole(role: DemoRole) {
  return ensureState().users[role];
}

export function listDemoUsers() {
  return Object.entries(ensureState().users).map(([personaKey,user])=>({ ...user, personaKey }));
}

export function createDemoSession(role: DemoRole): DemoSession {
  const user = getDemoUserByRole(role);
  if (!user || !user.isActive) throw new Error("Demo user not available");
  const token = `demo.${role}.${crypto.randomBytes(24).toString("hex")}`;
  const session: DemoSession = {
    token, userId: user.id, email: user.email, name: user.name,
    role: user.role, personaKey: role, isAdmin: role === "admin", issuedAt: nowIso(),
  };
  activeDemoSessions.set(token, session);
  return session;
}

export function revokeDemoSession(token: string | null | undefined): boolean {
  if (!token || typeof token !== "string") return false;
  return activeDemoSessions.delete(token);
}

export function parseDemoToken(token: string | null | undefined): DemoSession | null {
  if (!token || typeof token !== "string") return null;
  const session = activeDemoSessions.get(token);
  if (!session) return null;
  const issuedAt = Date.parse(session.issuedAt);
  if (!Number.isFinite(issuedAt) || Date.now() - issuedAt >= DEMO_SESSION_TTL_MS) {
    activeDemoSessions.delete(token);
    return null;
  }
  const user = getDemoUserByRole(session.personaKey as DemoRole);
  if (!user || !user.isActive || user.id !== session.userId) {
    activeDemoSessions.delete(token);
    return null;
  }
  return session;
}

export function demoPermissionsForRole(role: DemoRole): string[] {
  if (role === "admin") return ["project.view","project.configuration.view","project.configuration.manage","manage_contract_programs","buyer.manage","contract.manage","documents.view","documents.create","documents.review","reports.view","reports.generate","workflow.view","notifications.view","notifications.manage","project.members.manage","project.roles.manage","project.update"];
  const canonical = role === "warehouse" ? "warehouse_manager" : role === "pm_secondary" ? "pm" : role;
  const template = getCanonicalRoleTemplate(canonical);
  const permissions = new Set<string>(template?.permissionCodes || []);
  permissions.add("project.view");
  permissions.add("notifications.view");
  if (canonical === "pm") permissions.add("project.configuration.view");
  if (canonical === "project_admin") permissions.add("project.configuration.view");
  if (canonical === "contract_manager") { permissions.add("manage_contract_programs"); permissions.add("contract.manage"); }
  if (canonical === "pm") { permissions.add("project.configuration.manage"); permissions.add("manage_contract_programs"); permissions.add("contract.manage"); }
  if (canonical === "finance") permissions.add("reports.generate");
  if (canonical === "document_officer") permissions.add("documents.review");
  return [...permissions];
}
