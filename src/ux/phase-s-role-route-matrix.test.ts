import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { hasPageAccess, visiblePageKeys, type WorkspaceAccessUser } from "../../frontend/src/role-permissions";
import { CANONICAL_ROLE_TEMPLATES } from "../role-catalogue";

const read=(path:string)=>readFileSync(join(process.cwd(),path),"utf8");
const browserAcceptance=read("scripts/manual-trial-browser-acceptance.mjs");
const ROUTES = [
  {
    "path": "/",
    "keys": [
      "dashboard"
    ]
  },
  {
    "path": "/projects",
    "keys": [
      "projects"
    ]
  },
  {
    "path": "/pks-sites",
    "keys": [
      "pks-sites"
    ]
  },
  {
    "path": "/port-network",
    "keys": [
      "port-network"
    ]
  },
  {
    "path": "/maritime-operations",
    "keys": [
      "maritime-operations"
    ]
  },
  {
    "path": "/projects/:id",
    "keys": [
      "project-detail"
    ]
  },
  {
    "path": "/projects/:id/edit",
    "keys": [
      "project-edit"
    ]
  },
  {
    "path": "/projects/:id/configuration",
    "keys": [
      "project-configuration"
    ]
  },
  {
    "path": "/projects/:id/roles",
    "keys": [
      "project-roles"
    ]
  },
  {
    "path": "/projects/:id/members",
    "keys": [
      "project-members"
    ]
  },
  {
    "path": "/contracts",
    "keys": [
      "contracts"
    ]
  },
  {
    "path": "/operations",
    "keys": [
      "operations"
    ]
  },
  {
    "path": "/p1-workflows",
    "keys": [
      "p1-workflows"
    ]
  },
  {
    "path": "/my-work",
    "keys": [
      "my-work"
    ]
  },
  {
    "path": "/training",
    "keys": [
      "training"
    ]
  },
  {
    "path": "/field",
    "keys": [
      "field"
    ]
  },
  {
    "path": "/finance",
    "keys": [
      "finance"
    ]
  },
  {
    "path": "/compliance",
    "keys": [
      "compliance"
    ]
  },
  {
    "path": "/journal-entries",
    "keys": [
      "journal-entries"
    ]
  },
  {
    "path": "/reports",
    "keys": [
      "reports"
    ]
  },
  {
    "path": "/notifications",
    "keys": [
      "notifications"
    ]
  },
  {
    "path": "/people-work",
    "keys": [
      "people-work"
    ]
  },
  {
    "path": "/access",
    "keys": [
      "access"
    ]
  },
  {
    "path": "/shipment-allocations",
    "keys": [
      "shipment-allocations"
    ]
  },
  {
    "path": "/cash-advances",
    "keys": [
      "cash-advances"
    ]
  },
  {
    "path": "/payment-instructions",
    "keys": [
      "payment-instructions"
    ]
  },
  {
    "path": "/buyer",
    "keys": [
      "buyer"
    ]
  },
  {
    "path": "/supplier",
    "keys": [
      "supplier"
    ]
  },
  {
    "path": "/transporter",
    "keys": [
      "transporter"
    ]
  },
  {
    "path": "/warehouse",
    "keys": [
      "warehouse_manager"
    ]
  },
  {
    "path": "/funder",
    "keys": [
      "funder"
    ]
  }
] as const;
const EXPECTED_ROUTES: Record<string, readonly string[]> = {
  "platform_admin": [
    "/",
    "/projects",
    "/pks-sites",
    "/port-network",
    "/maritime-operations",
    "/projects/:id",
    "/projects/:id/edit",
    "/projects/:id/configuration",
    "/projects/:id/roles",
    "/projects/:id/members",
    "/contracts",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/finance",
    "/compliance",
    "/journal-entries",
    "/reports",
    "/notifications",
    "/people-work",
    "/access",
    "/shipment-allocations",
    "/cash-advances",
    "/payment-instructions"
  ],
  "project_admin": [
    "/",
    "/projects",
    "/port-network",
    "/projects/:id",
    "/projects/:id/edit",
    "/projects/:id/configuration",
    "/projects/:id/roles",
    "/projects/:id/members",
    "/p1-workflows",
    "/my-work",
    "/finance",
    "/compliance",
    "/journal-entries",
    "/reports",
    "/notifications",
    "/access",
    "/cash-advances"
  ],
  "pm": [
    "/",
    "/projects",
    "/pks-sites",
    "/port-network",
    "/maritime-operations",
    "/projects/:id",
    "/projects/:id/edit",
    "/projects/:id/configuration",
    "/projects/:id/roles",
    "/projects/:id/members",
    "/contracts",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/finance",
    "/compliance",
    "/reports",
    "/notifications",
    "/access",
    "/shipment-allocations",
    "/cash-advances",
    "/supplier",
    "/transporter",
    "/warehouse"
  ],
  "internal_auditor": [
    "/",
    "/projects",
    "/port-network",
    "/maritime-operations",
    "/projects/:id",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/finance",
    "/compliance",
    "/journal-entries",
    "/reports",
    "/notifications",
    "/shipment-allocations",
    "/cash-advances",
    "/transporter",
    "/warehouse"
  ],
  "procurement": [
    "/",
    "/projects",
    "/contracts",
    "/p1-workflows",
    "/my-work",
    "/notifications"
  ],
  "pks_site_manager": [
    "/",
    "/projects",
    "/my-work",
    "/field",
    "/notifications"
  ],
  "supplier": [
    "/",
    "/projects",
    "/p1-workflows",
    "/my-work",
    "/notifications",
    "/supplier"
  ],
  "buyer": [
    "/",
    "/projects",
    "/my-work",
    "/notifications"
  ],
  "contract_manager": [
    "/",
    "/projects",
    "/contracts",
    "/p1-workflows",
    "/my-work",
    "/notifications"
  ],
  "production_manager": [
    "/",
    "/projects",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/notifications",
    "/warehouse"
  ],
  "packing_supervisor": [
    "/",
    "/projects",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/notifications",
    "/warehouse"
  ],
  "qc_officer": [
    "/",
    "/projects",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/notifications",
    "/warehouse"
  ],
  "qa_manager": [
    "/",
    "/projects",
    "/port-network",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/compliance",
    "/notifications",
    "/warehouse"
  ],
  "laboratory_officer": [
    "/",
    "/projects",
    "/port-network",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/notifications"
  ],
  "hse_officer": [
    "/",
    "/projects",
    "/port-network",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/compliance",
    "/notifications"
  ],
  "warehouse_manager": [
    "/",
    "/projects",
    "/port-network",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/notifications",
    "/transporter",
    "/warehouse"
  ],
  "warehouse_officer": [
    "/",
    "/projects",
    "/port-network",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/notifications",
    "/transporter",
    "/warehouse"
  ],
  "inventory_controller": [
    "/",
    "/projects",
    "/port-network",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/notifications",
    "/transporter",
    "/warehouse"
  ],
  "transport_manager": [
    "/",
    "/projects",
    "/maritime-operations",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/notifications",
    "/shipment-allocations",
    "/transporter"
  ],
  "dispatcher": [
    "/",
    "/projects",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/notifications",
    "/transporter"
  ],
  "transporter": [
    "/",
    "/projects",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/notifications",
    "/transporter"
  ],
  "checker": [
    "/",
    "/projects",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/notifications",
    "/transporter"
  ],
  "driver": [
    "/",
    "/projects",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/notifications",
    "/transporter"
  ],
  "master_of_loading": [
    "/",
    "/projects",
    "/port-network",
    "/maritime-operations",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/compliance",
    "/notifications",
    "/shipment-allocations",
    "/warehouse"
  ],
  "loading_supervisor": [
    "/",
    "/projects",
    "/maritime-operations",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/notifications",
    "/shipment-allocations"
  ],
  "loading_operator": [
    "/",
    "/projects",
    "/maritime-operations",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/notifications",
    "/shipment-allocations"
  ],
  "terminal_representative": [
    "/",
    "/projects",
    "/port-network",
    "/maritime-operations",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/notifications",
    "/shipment-allocations"
  ],
  "shipping_agent": [
    "/",
    "/projects",
    "/port-network",
    "/maritime-operations",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/notifications",
    "/shipment-allocations"
  ],
  "marine_surveyor": [
    "/",
    "/projects",
    "/port-network",
    "/maritime-operations",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/notifications",
    "/shipment-allocations"
  ],
  "ship_master": [
    "/",
    "/projects",
    "/port-network",
    "/maritime-operations",
    "/p1-workflows",
    "/my-work",
    "/notifications"
  ],
  "finance": [
    "/",
    "/projects",
    "/projects/:id",
    "/my-work",
    "/finance",
    "/reports",
    "/notifications",
    "/cash-advances"
  ],
  "accounting": [
    "/",
    "/projects",
    "/projects/:id",
    "/my-work",
    "/journal-entries",
    "/reports",
    "/notifications"
  ],
  "accounting_checker": [
    "/",
    "/projects",
    "/projects/:id",
    "/my-work",
    "/journal-entries",
    "/notifications"
  ],
  "cashier": [
    "/",
    "/projects",
    "/my-work",
    "/finance",
    "/reports",
    "/notifications",
    "/cash-advances",
    "/payment-instructions"
  ],
  "funder": [
    "/",
    "/projects",
    "/projects/:id",
    "/notifications",
    "/funder"
  ],
  "document_officer": [
    "/",
    "/projects",
    "/port-network",
    "/projects/:id",
    "/my-work",
    "/compliance",
    "/notifications"
  ],
  "external_provider": [
    "/",
    "/projects",
    "/projects/:id",
    "/my-work",
    "/compliance",
    "/notifications"
  ],
  "field_manager": [
    "/",
    "/projects",
    "/projects/:id",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/field",
    "/notifications",
    "/transporter"
  ],
  "regulatory_compliance_officer": [
    "/",
    "/projects",
    "/port-network",
    "/maritime-operations",
    "/projects/:id",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/compliance",
    "/notifications",
    "/shipment-allocations",
    "/warehouse"
  ],
  "viewer": [
    "/",
    "/projects",
    "/port-network",
    "/maritime-operations",
    "/projects/:id",
    "/operations",
    "/p1-workflows",
    "/my-work",
    "/reports",
    "/notifications",
    "/shipment-allocations",
    "/warehouse"
  ]
};

function userForRole(roleCode:string, permissions:readonly string[], platform=false):WorkspaceAccessUser {
 return {
  role:roleCode,
  platformAdmin:platform,
  isAdmin:platform,
  selectedProjectId:platform ? "" : "UX-MATRIX-PROJECT",
  projectPermissions:[...permissions],
  projectPermissionsLoading:false,
  projectMemberships:platform ? [] : [{
   isActive:true,
   projectId:"UX-MATRIX-PROJECT",
   roleAssignments:[{roleCode,isActive:true,roleIsActive:true}],
  }],
 };
}

describe("UX-02 canonical role × guarded route matrix",()=>{
 it("backtests all 40 canonical role templates against every current direct route guard",()=>{
  expect(CANONICAL_ROLE_TEMPLATES).toHaveLength(40);
  const actual:Record<string,string[]>={};
  for(const role of CANONICAL_ROLE_TEMPLATES){
   const user=userForRole(role.code,role.permissionCodes,role.scope==="platform");
   actual[role.code]=ROUTES.filter(route=>route.keys.some(key=>hasPageAccess(key,user))).map(route=>route.path);
  }
  expect(actual).toEqual(EXPECTED_ROUTES);
 });

 it("keeps the route inventory in exact parity with every guarded App route and its permission key",()=>{
  const app=read("frontend/src/App.tsx");
  const guarded=[...app.matchAll(/<Route\s+path="([^"]+)"\s+element=\{<RoleGuard\s+allowedKeys=\{\[(.*?)\]\}/g)];
  const actual=new Map(guarded.map(match=>[
   match[1],
   [...match[2].matchAll(/['"]([^'"]+)['"]/g)].map(([,key])=>key),
  ]));
  expect(guarded).toHaveLength(ROUTES.length);
  expect(actual.size).toBe(ROUTES.length);
  expect([...actual.keys()].sort()).toEqual(ROUTES.map(route=>route.path).sort());
  for(const route of ROUTES)expect(actual.get(route.path),route.path).toEqual([...route.keys]);
 });

 it("keeps the route inventory synchronized with the active App router",()=>{
  const app=read("frontend/src/App.tsx");
  for(const route of ROUTES){
   expect(app).toContain(`path="${route.path}"`);
   for(const key of route.keys){
    const escaped=key.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
    expect(app).toMatch(new RegExp(`allowedKeys=\\{\\[\\s*['"]${escaped}['"]\\s*\\]\\}`));
   }
  }
  expect(app).toContain('<Route path="/projects/create" element={<Navigate to="/projects" replace />} />');
 });

 it("keeps Dashboard People shortcut aligned with the platform-only People & Work route",()=>{
  const dashboard=read("frontend/src/RoleDashboardPage.tsx");
  expect(dashboard).toContain("'/people-work':'people-work'");
  expect(dashboard).not.toContain("'/people-work':'access'");
 });
 it("requires a verified Buyer identity feature flag for the Buyer portal",()=>{
  const buyer=userForRole("buyer",["buyer.requirement.view","buyer.shipment.view","documents.view","shipment.view"]);
  expect(hasPageAccess("buyer",buyer)).toBe(false);
  expect(visiblePageKeys(buyer)).not.toContain("buyer");
  buyer.buyerPortalEnabled=true;
  expect(hasPageAccess("buyer",buyer)).toBe(true);
  expect(visiblePageKeys(buyer)).toContain("buyer");
 });

 it("fails closed for expired/revoked/inactive assignments, wrong Project and permission-loading states",()=>{
  const driver=userForRole("driver",["record_truck_trips","verify_checkpoints","dispatch.view","dispatch.update","hse.action.respond"]);
  expect(hasPageAccess("field",driver)).toBe(true);
  expect(hasPageAccess("my-work",driver)).toBe(true);
  driver.projectMemberships![0].roleAssignments![0].revokedAt=new Date().toISOString();
  expect(hasPageAccess("field",driver)).toBe(false);
  expect(hasPageAccess("my-work",driver)).toBe(false);

  const expired=userForRole("driver",["record_truck_trips","verify_checkpoints","dispatch.view"]);
  expired.projectMemberships![0].roleAssignments![0].expiresAt=new Date(Date.now()-60_000).toISOString();
  expect(hasPageAccess("field",expired)).toBe(false);
  expect(hasPageAccess("my-work",expired)).toBe(false);

  const inactiveRole=userForRole("driver",["record_truck_trips","verify_checkpoints","dispatch.view"]);
  inactiveRole.projectMemberships![0].roleAssignments![0].roleIsActive=false;
  expect(hasPageAccess("field",inactiveRole)).toBe(false);

  const inactiveMembership=userForRole("driver",["record_truck_trips","verify_checkpoints","dispatch.view"]);
  inactiveMembership.projectMemberships![0].isActive=false;
  expect(hasPageAccess("field",inactiveMembership)).toBe(false);

  const wrongProject=userForRole("driver",["record_truck_trips","verify_checkpoints","dispatch.view"]);
  wrongProject.selectedProjectId="OTHER-PROJECT";
  expect(hasPageAccess("field",wrongProject)).toBe(false);
  const loading=userForRole("pm",["contract.view"]);
  loading.projectPermissionsLoading=true;
  expect(hasPageAccess("contracts",loading)).toBe(false);
  loading.projectPermissionsLoading=false;
  loading.projectPermissionsError="permission API unavailable";
  expect(hasPageAccess("contracts",loading)).toBe(false);
 });

 it("keeps Platform Admin People & Work separate from Project Admin Access & Role",()=>{
  const projectAdmin=userForRole("project_admin",["project.members.view","project.roles.manage"]);
  const platformAdmin:WorkspaceAccessUser={platformAdmin:true,isAdmin:true,selectedProjectId:"",projectPermissions:[],projectMemberships:[]};
  expect(hasPageAccess("access",projectAdmin)).toBe(true);
  expect(hasPageAccess("people-work",projectAdmin)).toBe(false);
  expect(visiblePageKeys(projectAdmin)).not.toContain("people-work");
  expect(hasPageAccess("people-work",platformAdmin)).toBe(true);
  expect(visiblePageKeys(platformAdmin)).toContain("people-work");
 });

 it("keeps portal-only partners out of internal Port/Maritime while preserving assigned specialist roles",()=>{
  const buyer=userForRole("buyer",["buyer.shipment.view","documents.view","shipment.view"]);
  const supplier=userForRole("supplier",["supplier.view","product.view","documents.view","shipment.view"]);
  const provider=userForRole("external_provider",["project.view","document.view","document.download","documents.view","documents.create","documents.upload","view_published_docs"]);
  for(const partner of [buyer,supplier,provider]){
   expect(hasPageAccess("port-network",partner)).toBe(false);
   expect(hasPageAccess("maritime-operations",partner)).toBe(false);
  }
  const shippingAgent=userForRole("shipping_agent",["shipment.view","shipping.view","shipping.create","vessel.view","vessel.nominate","vessel.port_call.manage","voyage.view","voyage.create","documents.view","shipping.laytime.view","shipping.laytime.manage","lc.view","lc.update","lc.discrepancy.manage","lc.present","hse.action.respond"]);
  expect(hasPageAccess("port-network",shippingAgent)).toBe(true);
  expect(hasPageAccess("maritime-operations",shippingAgent)).toBe(true);
  shippingAgent.projectMemberships![0].roleAssignments!.push({roleCode:"buyer",isActive:true,roleIsActive:true});
  expect(hasPageAccess("maritime-operations",shippingAgent)).toBe(true);
 });
 it("restores denied direct-route attempts to the originating partner or dashboard route",()=>{
  const start=browserAcceptance.indexOf("async function assertDirectRouteDenied");
  const end=browserAcceptance.indexOf("\n}\n",start)+3;
  const helper=browserAcceptance.slice(start,end);
  expect(start).toBeGreaterThanOrEqual(0);
  expect(helper).toContain("const originalPath=new URL(originalUrl).pathname");
  expect(helper).toContain("location.pathname===expectedPath");
  expect(helper).toContain('document.querySelector(".app-frame")!==null');
  expect(helper).toContain('document.querySelector(".sidebar")?.inert===false');
  expect(helper).not.toContain('locator(".role-dashboard")');
 });

 it("waits for Project Admin permissions to resolve before asserting the Access & Role navigation entry",()=>{
  const start=browserAcceptance.indexOf('const accessLink=participantPage.getByRole("link",{name:"Akses & Role"})');
  const end=browserAcceptance.indexOf("await accessLink.click();",start)+ "await accessLink.click();".length;
  const accessCheck=browserAcceptance.slice(start,end);
  expect(start).toBeGreaterThanOrEqual(0);
  expect(accessCheck).toContain('await accessLink.waitFor({state:"visible",timeout:15000})');
  expect(accessCheck).toContain("permission-filtered navigation item");
  expect(accessCheck).toContain("selectedProject");
  expect(accessCheck).toContain("Project Admin Akses & Role link did not appear");
 });

});
