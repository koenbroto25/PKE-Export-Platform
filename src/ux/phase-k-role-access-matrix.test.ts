import { describe, expect, it } from "vitest";
import { hasPageAccess, visiblePageKeys, type WorkspaceAccessUser } from "../../frontend/src/role-permissions";
import { CANONICAL_ROLE_TEMPLATES } from "../role-catalogue";
import { readFileSync } from "node:fs";
import { join } from "node:path";
const make=(role:string,permissions:string[],overrides:Partial<WorkspaceAccessUser>={}) : WorkspaceAccessUser=>({
 selectedProjectId:"SIM-PROJECT-001",projectPermissions:permissions,projectPermissionsLoading:false,
 projectMemberships:[{isActive:true,projectId:"SIM-PROJECT-001",roleAssignments:[{roleCode:role,isActive:true,roleIsActive:true}]}],
 ...overrides,
});
describe("Phase K role dashboard and workspace access matrix",()=>{
 it("exposes Training Center to Manual Trial project participants but limits run creation to trainers",()=>{
  const trainer:WorkspaceAccessUser={manualTrialMode:true,isAdmin:true,projectMemberships:[]};
  expect(hasPageAccess("training",trainer)).toBe(true);
  const pmParticipant=make("pm_secondary",[],{manualTrialMode:true});
  expect(hasPageAccess("training",pmParticipant)).toBe(true);
  const documentOfficer=make("document_officer",[],{manualTrialMode:true});
  expect(hasPageAccess("training",documentOfficer)).toBe(true);
  expect(hasPageAccess("training",make("pm_secondary",[],{manualTrialMode:false}))).toBe(false);
  expect(hasPageAccess("training",make("pm_secondary",[],{manualTrialMode:true,projectMemberships:[]}))).toBe(false);
 });
 it("allows a globally appointed PM to reach Project portfolio before any Project membership exists",()=>{
  const appointed:WorkspaceAccessUser={selectedProjectId:"",projectPermissions:[],projectMemberships:[],globalPmAppointed:true};
  expect(hasPageAccess("projects",appointed)).toBe(true);
  expect(visiblePageKeys(appointed)).toContain("projects");
  expect(hasPageAccess("projects",{...appointed,globalPmAppointed:false})).toBe(false);
 });
 it("shows project dashboard only to an active selected-project member",()=>{
  expect(hasPageAccess("dashboard",make("viewer",[]))).toBe(true);
  expect(hasPageAccess("dashboard",make("viewer",[],{selectedProjectId:"SIM-PROJECT-002"}))).toBe(false);
  expect(hasPageAccess("dashboard",{projectMemberships:[{isActive:true,roleAssignments:[]}]})).toBe(true);
  expect(hasPageAccess("dashboard",make("viewer",[],{projectMemberships:[]}))).toBe(false);
 });
 it("fails closed while permission loading or permission fetch error exists",()=>{
  const u=make("pm",["contract.view"],{projectPermissionsLoading:true});
  expect(hasPageAccess("contracts",u)).toBe(false);
  expect(hasPageAccess("operations",make("pm",["operations.view"],{projectPermissionsError:"permission fetch failed"}))).toBe(false);
 });
 it("keeps finance page restricted by both role and permission",()=>{
  expect(hasPageAccess("finance",make("finance",["finance.view"]))).toBe(true);
  expect(hasPageAccess("finance",make("warehouse_manager",["finance.view"]))).toBe(false);
  expect(hasPageAccess("finance",make("pm",["finance.view"]))).toBe(true);
  expect(hasPageAccess("finance",make("finance",[]))).toBe(false);
 });
 it("restricts reports to designated roles even if permission exists",()=>{
  expect(hasPageAccess("reports",make("viewer",["reports.view"]))).toBe(true);
  expect(hasPageAccess("reports",make("driver",["reports.view"]))).toBe(false);
  expect(hasPageAccess("reports",make("finance",["report.view"]))).toBe(true);
 });
 it("exposes the trip workspace only to scoped dispatch, trip-recording or checkpoint-verification permissions",()=>{
  expect(hasPageAccess("transporter",make("transporter",["record_truck_trips","verify_checkpoints"]))).toBe(true);
  expect(hasPageAccess("transporter",make("driver",["record_truck_trips","verify_checkpoints"]))).toBe(true);
  expect(hasPageAccess("transporter",make("transporter",["record_truck_trips"]))).toBe(true);
  expect(hasPageAccess("transporter",make("checker",["verify_checkpoints"]))).toBe(true);
  expect(hasPageAccess("transporter",make("warehouse_officer",["warehouse.receipt.create"]))).toBe(true);
  expect(hasPageAccess("transporter",make("pm",["logistics.view"]))).toBe(false);
 });
 it("requires scoped warehouse, supplier and funder capabilities",()=>{
  expect(hasPageAccess("warehouse",make("warehouse_manager",["warehouse.view","inventory.view"]))).toBe(true);
  expect(hasPageAccess("warehouse",make("warehouse_manager",["warehouse.view"]))).toBe(true);
  expect(hasPageAccess("warehouse",make("warehouse_manager",[]))).toBe(false);
  expect(hasPageAccess("supplier",make("supplier",["supplier.view","shipment.view"]))).toBe(true);
  expect(hasPageAccess("supplier",make("supplier",["supplier.view"]))).toBe(false);
  expect(hasPageAccess("funder",make("funder",["funder.view"]))).toBe(true);
  expect(hasPageAccess("funder",make("finance",["funder.view"]))).toBe(false);
 });
 it("keeps compliance inaccessible to partner-only roles and requires a non-external permission",()=>{
  expect(hasPageAccess("compliance",make("document_officer",["documents.view","compliance.view"]))).toBe(true);
  expect(hasPageAccess("compliance",make("buyer",["documents.view","buyer.shipment.view"]))).toBe(false);
  expect(hasPageAccess("compliance",make("viewer",["project.view"]))).toBe(false);
 });
 it("keeps Field Capture and My Work role-specific and project-scoped",()=>{
  expect(hasPageAccess("field",make("master_of_loading",["operations.view"]))).toBe(true);
  expect(hasPageAccess("field",make("finance",["operations.view"]))).toBe(false);
  expect(hasPageAccess("my-work",make("pm",["project.tasks.view"]))).toBe(true);
  expect(hasPageAccess("my-work",make("funder",["project.tasks.view"]))).toBe(false);
  expect(hasPageAccess("field",make("driver",["operations.view"],{selectedProjectId:""}))).toBe(false);
 });
 it("exposes only pages allowed by the current role and permissions",()=>{
  const u=make("warehouse_manager",["warehouse.view","inventory.view","project.view"]);
  const pages=visiblePageKeys(u);
  expect(pages).toContain("dashboard");
  expect(pages).toContain("warehouse");
  expect(pages).not.toContain("finance");
  expect(pages).not.toContain("access");
  expect(pages).toContain("transporter");
 });
 it("keeps notifications available and access management platform-admin gated",()=>{
  expect(hasPageAccess("notifications",make("viewer",[]))).toBe(true);
  expect(hasPageAccess("access",make("viewer",[]))).toBe(false);
  expect(hasPageAccess("access",make("viewer",[],{platformAdmin:true}))).toBe(true);
  expect(hasPageAccess("port-network",make("viewer",[],{platformAdmin:true}))).toBe(true);
 });
});

 it("provides a role dashboard metadata entry for every canonical role and a project dashboard for every active membership",()=>{
  const dashboardSource=readFileSync(join(process.cwd(),"frontend/src/RoleDashboardPage.tsx"),"utf8");
  const metaKeys=CANONICAL_ROLE_TEMPLATES.map(r=>r.code).filter(code=>dashboardSource.includes(`  ${code}: { label:`));
  const missing=CANONICAL_ROLE_TEMPLATES.map(r=>r.code).filter(code=>!metaKeys.includes(code));
  expect(missing).toEqual([]);
  for(const role of CANONICAL_ROLE_TEMPLATES.filter(r=>r.scope==="project")){
   expect(hasPageAccess("dashboard",make(role.code,[])),role.code).toBe(true);
  }
 });

 it("backtests key canonical role templates against actual page access gates",()=>{
  const canonical=(code:string,extra:Partial<WorkspaceAccessUser>={})=>{
   const template=CANONICAL_ROLE_TEMPLATES.find(r=>r.code===code);expect(template,code).toBeTruthy();
   return make(code,[...(template?.permissionCodes||[])],extra);
  };
  const pm=canonical("pm");
  expect(hasPageAccess("finance",pm)).toBe(true);
  expect(hasPageAccess("reports",pm)).toBe(true);
  expect(hasPageAccess("port-network",pm)).toBe(true);
  const finance=canonical("finance");
  expect(hasPageAccess("finance",finance)).toBe(true);
  expect(hasPageAccess("reports",finance)).toBe(true);
  expect(hasPageAccess("journal-entries",finance)).toBe(false);
  const accounting=canonical("accounting");
  expect(hasPageAccess("journal-entries",accounting)).toBe(true);
  expect(hasPageAccess("reports",accounting)).toBe(true);
  expect(hasPageAccess("finance",accounting)).toBe(false);
  const viewer=canonical("viewer");
  expect(hasPageAccess("reports",viewer)).toBe(true);
  expect(hasPageAccess("compliance",viewer)).toBe(false);
  const buyer=canonical("buyer",{buyerPortalEnabled:true});
  expect(hasPageAccess("buyer",buyer)).toBe(true);
  expect(hasPageAccess("compliance",canonical("buyer"))).toBe(false);
  expect(hasPageAccess("supplier",canonical("supplier"))).toBe(true);
  const funder=canonical("funder");
  expect(hasPageAccess("funder",funder)).toBe(true);
  expect(hasPageAccess("finance",funder)).toBe(false);
  expect(hasPageAccess("reports",funder)).toBe(false);
  expect(hasPageAccess("field",canonical("qc_officer"))).toBe(true);
  expect(hasPageAccess("p1-workflows",canonical("qc_officer"))).toBe(true);
  expect(hasPageAccess("warehouse",canonical("warehouse_manager"))).toBe(true);
  expect(hasPageAccess("field",canonical("warehouse_manager"))).toBe(true);
  expect(hasPageAccess("transporter",canonical("transporter"))).toBe(true);
  expect(hasPageAccess("field",canonical("transporter"))).toBe(true);
  const admin=canonical("project_admin");
  expect(hasPageAccess("access",admin)).toBe(true);
  expect(hasPageAccess("finance",admin)).toBe(true);
 });


describe("UX-02 Platform Admin vs Project Admin navigation boundary",()=>{
 it("keeps People & Work platform-only while preserving Project-scoped Access & Role",()=>{
  const projectAdmin=make("project_admin",["project.members.view","project.roles.manage"]);
  const platformAdmin:WorkspaceAccessUser={platformAdmin:true,selectedProjectId:"",projectPermissions:[],projectMemberships:[]};
  expect(hasPageAccess("access",projectAdmin)).toBe(true);
  expect(hasPageAccess("people-work",projectAdmin)).toBe(false);
  expect(visiblePageKeys(projectAdmin)).not.toContain("people-work");
  expect(hasPageAccess("people-work",platformAdmin)).toBe(true);
  expect(visiblePageKeys(platformAdmin)).toContain("people-work");
 });
});


describe("UX-02 partner portal isolation from internal Port and Maritime navigation",()=>{
 it("does not infer internal Port Network or Maritime access from partner document/shipment read permissions alone",()=>{
  const buyer=make("buyer",["buyer.shipment.view","documents.view","shipment.view"],{buyerPortalEnabled:true});
  const supplier=make("supplier",["supplier.view","product.view","documents.view","shipment.view"]);
  const provider=make("external_provider",["project.view","document.view","document.download","documents.view","documents.create","documents.upload"]);
  expect(hasPageAccess("buyer",buyer)).toBe(true);
  for(const partner of [buyer,supplier,provider]){
   expect(hasPageAccess("port-network",partner)).toBe(false);
   expect(hasPageAccess("maritime-operations",partner)).toBe(false);
  }
 });
 it("preserves explicit legacy Project capability grants when role-assignment metadata is absent",()=>{
  const legacyPortUser:WorkspaceAccessUser={selectedProjectId:"SIM-PROJECT-001",projectPermissions:["port.view"],projectMemberships:[]};
  const legacyMaritimeUser:WorkspaceAccessUser={selectedProjectId:"SIM-PROJECT-001",projectPermissions:["voyage.view"],projectMemberships:[]};
  expect(hasPageAccess("port-network",legacyPortUser)).toBe(true);
  expect(hasPageAccess("maritime-operations",legacyMaritimeUser)).toBe(true);
 });
 it("keeps explicitly assigned maritime/terminal external roles and mixed-role users usable",()=>{
  const agent=make("shipping_agent",["port.view","documents.view","shipping.view","shipment.view","voyage.view","vessel.view","vessel.nominate","hse.action.respond"]);
  const terminal=make("terminal_representative",["port.view","port.depth.view","port.depth.submit","vessel.port_call.confirm","shipping.view","shipment.view","loading.ticket.create","shipping.laytime.view","hse.action.respond"]);
  expect(hasPageAccess("port-network",agent)).toBe(true);
  expect(hasPageAccess("maritime-operations",agent)).toBe(true);
  expect(hasPageAccess("port-network",terminal)).toBe(true);
  expect(hasPageAccess("maritime-operations",terminal)).toBe(true);
  const mixed=make("buyer",["buyer.shipment.view","documents.view","shipment.view"],{buyerPortalEnabled:true});
  mixed.projectMemberships![0].roleAssignments!.push({roleCode:"shipping_agent",isActive:true,roleIsActive:true});
  expect(hasPageAccess("port-network",mixed)).toBe(true);
  expect(hasPageAccess("maritime-operations",mixed)).toBe(true);
 });
});


describe("UX permission lifecycle must fail closed for stale or revoked Project roles",()=>{
 it("denies internal Port and Maritime navigation when the only operational assignment is expired",()=>{
  const expired=make("shipping_agent",["port.view","documents.view","shipping.view","shipment.view","voyage.view"]);
  expired.projectMemberships![0].roleAssignments![0].expiresAt="2000-01-01T00:00:00.000Z";
  expect(hasPageAccess("port-network",expired)).toBe(false);
  expect(hasPageAccess("maritime-operations",expired)).toBe(false);
 });

 it("denies internal Port and Maritime navigation when the only operational assignment is revoked or inactive",()=>{
  const revoked=make("shipping_agent",["port.view","documents.view","shipping.view","shipment.view","voyage.view"]);
  revoked.projectMemberships![0].roleAssignments![0].revokedAt="2026-12-01T00:00:00.000Z";
  const inactive=make("shipping_agent",["port.view","documents.view","shipping.view","shipment.view","voyage.view"]);
  inactive.projectMemberships![0].roleAssignments![0].isActive=false;
  const roleDisabled=make("shipping_agent",["port.view","documents.view","shipping.view","shipment.view","voyage.view"]);
  roleDisabled.projectMemberships![0].roleAssignments![0].roleIsActive=false;
  for(const user of [revoked,inactive,roleDisabled]){
   expect(hasPageAccess("port-network",user)).toBe(false);
   expect(hasPageAccess("maritime-operations",user)).toBe(false);
  }
 });

 it("does not reuse the legacy capability fallback when membership exists only on another Project",()=>{
  const wrongProject:WorkspaceAccessUser={
   selectedProjectId:"SIM-PROJECT-001",
   projectPermissions:["port.view","documents.view","shipping.view","shipment.view","voyage.view"],
   projectMemberships:[{isActive:true,projectId:"SIM-PROJECT-002",roleAssignments:[{roleCode:"shipping_agent",isActive:true,roleIsActive:true}]}],
  };
  expect(hasPageAccess("port-network",wrongProject)).toBe(false);
  expect(hasPageAccess("maritime-operations",wrongProject)).toBe(false);
 });

 it("keeps the legacy permission-only fallback only for principals without membership metadata",()=>{
  const legacyPort:WorkspaceAccessUser={selectedProjectId:"SIM-PROJECT-001",projectPermissions:["port.view"],projectMemberships:[]};
  const legacyMaritime:WorkspaceAccessUser={selectedProjectId:"SIM-PROJECT-001",projectPermissions:["voyage.view"],projectMemberships:[]};
  expect(hasPageAccess("port-network",legacyPort)).toBe(true);
  expect(hasPageAccess("maritime-operations",legacyMaritime)).toBe(true);
 });

 it("hides Field Capture and My Work while Project permissions are loading or failed",()=>{
  const loading=make("driver",["operations.view","project.tasks.view"],{projectPermissionsLoading:true});
  const failed=make("driver",["operations.view","project.tasks.view"],{projectPermissionsError:"permission source unavailable"});
  for(const user of [loading,failed]){
   expect(hasPageAccess("field",user)).toBe(false);
   expect(hasPageAccess("my-work",user)).toBe(false);
  }
  const resolved=make("driver",["operations.view","project.tasks.view"]);
  expect(hasPageAccess("field",resolved)).toBe(true);
  expect(hasPageAccess("my-work",resolved)).toBe(true);
 });

 it("denies Field Capture and My Work when the selected Project membership is inactive",()=>{
  const inactive=make("driver",["operations.view","project.tasks.view"]);
  inactive.projectMemberships![0].isActive=false;
  expect(hasPageAccess("field",inactive)).toBe(false);
  expect(hasPageAccess("my-work",inactive)).toBe(false);
 });
 it("does not preserve legacy internal-route capability fallback for known partner-only principals",()=>{
  for(const role of ["buyer","Supplier","External Provider","Funder"]){
   const partner:WorkspaceAccessUser={
    role,selectedProjectId:"SIM-PROJECT-001",
    projectPermissions:["port.view","documents.view","shipment.view","shipping.view","voyage.view"],
    projectMemberships:[],
   };
   expect(hasPageAccess("port-network",partner),role).toBe(false);
   expect(hasPageAccess("maritime-operations",partner),role).toBe(false);
  }
 });

});
