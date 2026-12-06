import type { Express, Request, Response } from "express";
import { getDemoState, nextDemoId, touchDemoState, listDemoUsers, canDemoUserAccessProject, revokeDemoSession } from "./store.ts";
import { demoRequireProjectPermission, demoRequireAnyPermission } from "./auth.ts";
import { CANONICAL_ROLE_TEMPLATES } from "../role-catalogue.ts";

const state = () => getDemoState() as any;
const now = () => new Date().toISOString();
const send = (res: Response, body: any, status = 200) => res.status(status).json(body);
const rows = (key: string): any[] => (state()[key] ||= []);
function project(req: Request, res: Response, permission: string | string[], projectId?: string) {
  const allowed = Array.isArray(permission) ? demoRequireAnyPermission(req, res, permission) : demoRequireProjectPermission(req, res, permission);
  if (!allowed) return null;
  const id = projectId || String(req.params.projectId || req.params.id || req.body?.projectId || req.body?.project_id || req.query.projectId || req.query.project_id || "");
  const p = state().projects.find((x: any) => x.id === id);
  if (!p || !canDemoUserAccessProject((req as any).demo.session, p)) { send(res, { error: "Project not found", code: "DEMO_PROJECT_NOT_FOUND", demo: true }, 404); return null; }
  return p;
}
function audit(type: string, req: Request, projectId: string | null, entity: any, details: any = {}) {
  const event = { id: nextDemoId("EVENT"), event_type: type, project_id: projectId, entity_id: entity?.id || null, actor_user_id: (req as any).user?.id || null, details, server_timestamp: now(), source: "manual_trial_synthetic", demo: true };
  state().events.unshift(event); return event;
}
function validText(v: any, min = 2, max = 200) { return typeof v === "string" && v.trim().length >= min && v.trim().length <= max; }
function qty(v: any) { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; }
function listForProject(key: string, projectId: string) { return rows(key).filter((x: any) => x.project_id === projectId); }
function canonicalDemoRole(user: any) {
  if (user.role === "admin") return "project_admin";
  if (user.role === "warehouse") return "warehouse_manager";
  if (user.role === "pm_secondary") return "pm";
  return user.role;
}
function projectRoleAssignment(p: any, user: any) {
  const list = rows("projectRoleAssignments");
  const existing = list.find((x: any) => x.project_id === p.id && x.user_id === user.id);
  if (existing) return existing;
  if (user.role === "pm_secondary" && user.id !== p.pm_user_id) return null;
  const roleCode = user.id === p.pm_user_id ? "pm" : canonicalDemoRole(user);
  const assignment = {
    id: roleCode === "pm" ? `DEMO-PM-ASSIGNMENT-${p.id}-${user.id}` : `DEMO-ROLE-ASSIGNMENT-${p.id}-${user.id}-${roleCode}`,
    project_id: p.id, user_id: user.id, project_role_id: `DEMO-ROLE-${roleCode.toUpperCase()}`,
    role_code: roleCode, role_name: CANONICAL_ROLE_TEMPLATES.find((x: any) => x.code === roleCode)?.label || roleCode,
    is_active: true, expires_at: null, revoked_at: null, created_at: p.created_at || now(), demo: true,
  };
  list.unshift(assignment);
  return assignment;
}

export function registerDemoWorkflowRoutes(app: Express) {
  // Project operating profile
  app.get("/api/v1/projects/:projectId/operating-profile", (req, res) => {
    const p = project(req, res, "project.view"); if (!p) return;
    const profile = rows("operatingProfiles").find((x: any) => x.project_id === p.id) || null;
    return send(res, { operatingProfile: profile, projectId: p.id, demo: true });
  });
  const saveOperatingProfile = (req: Request, res: Response) => {
    const p = project(req, res, "project.configuration.manage"); if (!p) return;
    const body = req.body || {};
    const allowed = ["originPksId","destinationPortId","productCode","targetQuantityMt","loadingWindowStart","loadingWindowEnd","incoterm","currencyCode","notes"];
    if (Object.keys(body).some(k => !allowed.includes(k))) return send(res, { error: "Unsupported operating profile field", code: "DEMO_PROFILE_FIELD_INVALID", demo: true }, 400);
    if (body.targetQuantityMt !== undefined && qty(body.targetQuantityMt) === null) return send(res, { error: "Target quantity must be positive", code: "DEMO_PROFILE_QUANTITY_INVALID", demo: true }, 400);
    if (body.loadingWindowStart && !Number.isFinite(Date.parse(body.loadingWindowStart))) return send(res, { error: "Invalid loading window start", demo: true }, 400);
    if (body.loadingWindowEnd && (!Number.isFinite(Date.parse(body.loadingWindowEnd)) || (body.loadingWindowStart && Date.parse(body.loadingWindowEnd) < Date.parse(body.loadingWindowStart)))) return send(res, { error: "Invalid loading window end", demo: true }, 400);
    const list = rows("operatingProfiles"); let record = list.find((x: any) => x.project_id === p.id);
    const before = record ? { ...record } : null;
    if (!record) { record = { id: nextDemoId("PROFILE"), project_id: p.id, created_at: now(), created_by: (req as any).user.id, demo: true }; list.unshift(record); }
    Object.assign(record, body, { updated_at: now(), updated_by: (req as any).user.id });
    audit("project_operating_profile_saved", req, p.id, record, { before, after: { ...record } }); touchDemoState();
    return send(res, { operatingProfile: record, demo: true });
  };
  app.put("/api/v1/projects/:projectId/operating-profile", saveOperatingProfile);
  app.patch("/api/v1/projects/:projectId/operating-profile", saveOperatingProfile);

  // Project roles and membership. Only canonical roles can be assigned; no arbitrary permission escalation.
  app.get("/api/v1/projects/:id/roles", (req, res) => {
    const p = project(req, res, "project.roles.manage"); if (!p) return;
    const explicit=rows("projectRoles").filter((x: any) => x.project_id === p.id); const assigned=new Set([...(p.assigned_user_ids||[]),...(p.pm_user_id?[p.pm_user_id]:[])]); const implicit=listDemoUsers().filter((u:any)=>assigned.has(u.id)).map((u:any)=>({id:"DEMO-ROLE-"+String(u.role).toUpperCase(),project_id:p.id,role_code:u.role,name:u.role,is_active:true,source:"canonical_assignment",demo:true})); const merged=[...explicit,...implicit.filter((x:any)=>!explicit.some((e:any)=>e.role_code===x.role_code))]; return send(res, { roles: merged, demo: true });
  });
  app.post("/api/v1/projects/:id/roles", (req, res) => {
    const p = project(req, res, "project.roles.manage"); if (!p) return;
    const code = String(req.body?.roleCode || req.body?.role_code || "");
    if (!validText(code, 2, 80) || !["pm","field_manager","qc_officer","document_officer","warehouse_manager","warehouse_officer","transport_manager","dispatcher","transporter","driver","checker","finance","buyer","supplier","funder"].includes(code)) return send(res, { error: "Only supported canonical demo roles may be assigned", code: "DEMO_ROLE_INVALID", demo: true }, 400);
    const existing = rows("projectRoles").find((x: any) => x.project_id === p.id && x.role_code === code && x.is_active);
    if (existing) return send(res, { error: "Role already active on Project", code: "DEMO_ROLE_EXISTS", demo: true }, 409);
    const role = { id: nextDemoId("PROJECT-ROLE"), project_id: p.id, role_code: code, name: String(req.body?.name || code), is_active: true, created_at: now(), created_by: (req as any).user.id, demo: true };
    rows("projectRoles").unshift(role); audit("project_role_created", req, p.id, role); touchDemoState();
    return send(res, { role, demo: true }, 201);
  });
  app.patch("/api/v1/projects/:id/roles/:roleId", (req, res) => {
    const p = project(req, res, "project.roles.manage"); if (!p) return;
    const role = rows("projectRoles").find((x: any) => x.id === req.params.roleId && x.project_id === p.id);
    if (!role) return send(res, { error: "Project role not found", demo: true }, 404);
    if (req.body?.isActive !== undefined && typeof req.body.isActive !== "boolean") return send(res, { error: "isActive must be boolean", demo: true }, 400);
    role.is_active = req.body?.isActive ?? role.is_active; role.updated_at = now();
    audit("project_role_updated", req, p.id, role, { is_active: role.is_active }); touchDemoState();
    return send(res, { role, demo: true });
  });
  app.delete("/api/v1/projects/:id/roles/:roleId", (req, res) => {
    const p = project(req, res, "project.roles.manage"); if (!p) return;
    const role = rows("projectRoles").find((x: any) => x.id === req.params.roleId && x.project_id === p.id);
    if (!role) return send(res, { error: "Project role not found", demo: true }, 404);
    role.is_active = false; role.revoked_at = now(); audit("project_role_revoked", req, p.id, role); touchDemoState();
    return send(res, { role, revoked: true, demo: true });
  });
  app.get("/api/v1/projects/:id/roles/:roleId/permissions", (req, res) => {
    const p = project(req, res, "project.roles.manage"); if (!p) return;
    const explicit=rows("projectRoles").find((x: any) => x.id === req.params.roleId && x.project_id === p.id); const roleCode=explicit?.role_code || String(req.params.roleId).replace(/^DEMO-ROLE-/,"").toLowerCase(); const canonical=CANONICAL_ROLE_TEMPLATES.find((x:any)=>x.code===roleCode); if(!canonical||(!explicit&&!((p.assigned_user_ids||[]).some((id:string)=>listDemoUsers().some((u:any)=>u.id===id&&u.role===roleCode))))) return send(res,{error:"Project role not found",demo:true},404); return send(res, { roleId: explicit?.id || req.params.roleId, permissionCodes: [...canonical.permissionCodes], readOnly: true, note: "Manual Trial uses canonical role permissions; custom permission grants are prohibited.", demo: true });
  });
  app.put("/api/v1/projects/:id/roles/:roleId/permissions", (req, res) => {
    const p = project(req, res, "project.roles.manage"); if (!p) return;
    const role = rows("projectRoles").find((x: any) => x.id === req.params.roleId && x.project_id === p.id);
    if (!role) return send(res, { error: "Project role not found", demo: true }, 404);
    return send(res, { error: "Custom permission grants are disabled; canonical role templates are enforced", code: "DEMO_CANONICAL_PERMISSIONS_LOCKED", demo: true }, 409);
  });

  app.get("/api/v1/projects/:id/members", (req, res) => {
    const p = project(req, res, "project.members.view"); if (!p) return;
    const ids = new Set([...(p.assigned_user_ids || []), ...(p.pm_user_id ? [p.pm_user_id] : [])]);
    const members = listDemoUsers().filter((u: any) => ids.has(u.id)).map((u: any) => {
      const assignment = projectRoleAssignment(p, u);
      return { id: `DEMO-MEMBER-${p.id}-${u.id}`, user_id: u.id, name: u.name, email: u.email, role_code: assignment?.role_code || null, is_active: u.isActive, joined_at: p.created_at, role_assignments: assignment ? [{ id: assignment.id, projectRoleId: assignment.project_role_id, roleCode: assignment.role_code, roleName: assignment.role_name, isActive: assignment.is_active, expiresAt: assignment.expires_at, revokedAt: assignment.revoked_at }] : [], demo: true };
    });
    return send(res, { members, demo: true });
  });
  app.post("/api/v1/projects/:id/members/invite", (req, res) => {
    const p = project(req, res, "project.members.manage"); if (!p) return;
    const user = listDemoUsers().find((u: any) => u.id === req.body?.userId && u.isActive);
    if (!user) return send(res, { error: "Only active synthetic personas may be added", code: "DEMO_USER_NOT_FOUND", demo: true }, 404);
    p.assigned_user_ids = [...new Set([...(p.assigned_user_ids || []), user.id])];
    const membership = { id: nextDemoId("MEMBER"), project_id: p.id, user_id: user.id, role_code: user.role, is_active: true, joined_at: now(), invited_by: (req as any).user.id, demo: true };
    rows("projectMembers").unshift(membership); audit("project_member_invited", req, p.id, membership); touchDemoState();
    return send(res, { member: membership, demo: true }, 201);
  });
  app.patch("/api/v1/projects/:id/members/:memberId", (req, res) => {
    const p = project(req, res, "project.members.manage"); if (!p) return;
    const m = rows("projectMembers").find((x: any) => x.id === req.params.memberId && x.project_id === p.id);
    if (!m) return send(res, { error: "Project member not found", demo: true }, 404);
    if (req.body?.isActive !== undefined && typeof req.body.isActive !== "boolean") return send(res, { error: "isActive must be boolean", demo: true }, 400);
    m.is_active = req.body?.isActive ?? m.is_active; m.updated_at = now(); audit("project_member_updated", req, p.id, m); touchDemoState();
    return send(res, { member: m, demo: true });
  });
  app.post("/api/v1/projects/:id/members/:memberId/revoke", (req, res) => {
    const p = project(req, res, "project.members.manage"); if (!p) return;
    const m = rows("projectMembers").find((x: any) => x.id === req.params.memberId && x.project_id === p.id);
    if (!m) return send(res, { error: "Project member not found", demo: true }, 404);
    if (m.user_id === p.pm_user_id) return send(res, { error: "Project PM must be reassigned through PM governance before revocation", code: "DEMO_PM_REASSIGN_REQUIRED", demo: true }, 409);
    m.is_active = false; m.revoked_at = now(); p.assigned_user_ids = (p.assigned_user_ids || []).filter((id: string) => id !== m.user_id);
    audit("project_member_revoked", req, p.id, m); touchDemoState(); return send(res, { member: m, demo: true });
  });

  // Platform Admin may add a canonical Project role; PM assignment remains on the separate appointment path.
  app.post("/api/v1/admin/projects/:projectId/members", (req, res) => {
    if ((req as any).user?.role !== "platform_admin") return send(res, { error: "Platform Admin role required", code: "DEMO_PLATFORM_ADMIN_REQUIRED", demo: true }, 403);
    const p = state().projects.find((x: any) => x.id === req.params.projectId);
    if (!p) return send(res, { error: "Project not found", code: "DEMO_PROJECT_NOT_FOUND", demo: true }, 404);
    const user = listDemoUsers().find((x: any) => x.id === req.body?.userId && x.isActive);
    const roleId = String(req.body?.projectRoleId || "");
    const roleCode = roleId.replace(/^DEMO-ROLE-/, "").toLowerCase();
    const canonical = CANONICAL_ROLE_TEMPLATES.find((x: any) => x.code === roleCode && x.scope === "project");
    const reason = String(req.body?.reason || "").trim();
    if (!user || !canonical) return send(res, { error: "Active synthetic user and canonical Project role are required", code: "DEMO_MEMBER_ROLE_INVALID", demo: true }, 400);
    if (roleCode === "pm") return send(res, { error: "PM must be assigned through Admin PM appointment governance", code: "DEMO_PM_APPOINTMENT_REQUIRED", demo: true }, 409);
    if (reason.length < 5) return send(res, { error: "Reason must be at least 5 characters", code: "DEMO_REASON_REQUIRED", demo: true }, 400);
    const existing = rows("projectRoleAssignments").find((x: any) => x.project_id === p.id && x.user_id === user.id && x.role_code === roleCode && x.is_active);
    if (existing) return send(res, { error: "User already has this active Project role", code: "DEMO_ROLE_ASSIGNMENT_EXISTS", demo: true }, 409);
    const assignment = { id: `DEMO-ROLE-ASSIGNMENT-${p.id}-${user.id}-${roleCode}-${nextDemoId("A")}`, project_id: p.id, user_id: user.id, project_role_id: roleId, role_code: roleCode, role_name: canonical.label, is_active: true, expires_at: req.body?.expiresAt || null, revoked_at: null, reason, created_by: (req as any).user.id, created_at: now(), demo: true };
    rows("projectRoleAssignments").unshift(assignment);
    p.assigned_user_ids = [...new Set([...(p.assigned_user_ids || []), user.id])];
    audit("admin_project_role_assigned", req, p.id, assignment, { reason }); touchDemoState();
    return send(res, { member: { userId: user.id, roleAssignment: assignment }, demo: true }, 201);
  });

  app.post("/api/v1/projects/:id/role-assignments/:assignmentId/revoke", (req, res) => {
    const user = (req as any).user;
    const p = user?.role === "platform_admin"
      ? state().projects.find((x: any) => x.id === req.params.id)
      : project(req, res, ["project.members.manage", "project.roles.manage"]);
    if (!p) { if (user?.role === "platform_admin") send(res, { error: "Project not found", code: "DEMO_PROJECT_NOT_FOUND", demo: true }, 404); return; }
    const assignment = rows("projectRoleAssignments").find((x: any) => x.id === req.params.assignmentId && x.project_id === p.id);
    if (!assignment || assignment.is_active === false) return send(res, { error: "Active role assignment not found", code: "DEMO_ROLE_ASSIGNMENT_NOT_FOUND", demo: true }, 404);
    if (assignment.role_code === "pm") return send(res, { error: "PM must be reassigned through Admin PM appointment governance", code: "DEMO_PM_APPOINTMENT_REQUIRED", demo: true }, 409);
    const reason = String(req.body?.reason || "").trim();
    if (reason.length < 5) return send(res, { error: "Revocation reason must be at least 5 characters", code: "DEMO_REASON_REQUIRED", demo: true }, 400);
    assignment.is_active = false; assignment.revoked_at = now(); assignment.revoked_by = user.id; assignment.revocation_reason = reason;
    audit("project_role_assignment_revoked", req, p.id, assignment, { reason }); touchDemoState();
    return send(res, { roleAssignment: assignment, membershipPreserved: true, demo: true });
  });

  // Shipment planning precedes lot allocation; allocations must reference a real same-Project shipment.
  app.get("/api/v1/shipments", (req,res)=>{
    if(!demoRequireAnyPermission(req,res,["shipping.view","shipment.view"]))return;
    const allowed=new Set(state().projects.filter((p:any)=>canDemoUserAccessProject((req as any).demo.session,p)).map((p:any)=>p.id));
    const pid=String(req.query.projectId||"");
    return send(res,{shipments:rows("shipments").filter((x:any)=>allowed.has(x.project_id)&&(!pid||x.project_id===pid)),demo:true});
  });
  app.post("/api/v1/shipments", (req,res)=>{
    const b=req.body||{},p=project(req,res,["shipping.create","shipping.update"]);if(!p)return;
    const code=String(b.shipmentCode||b.code||"").trim(),quantity=qty(b.quantityMt??b.quantity),unit=String(b.unit||"MT").toUpperCase(),quantityMt=quantity===null?null:(unit==="KG"?quantity/1000:quantity);
    if(!validText(code,3,80)||quantityMt===null||quantityMt<=0||!["MT","KG"].includes(unit)||(b.plannedDate&&!Number.isFinite(Date.parse(b.plannedDate))))return send(res,{error:"Shipment code, positive quantity, supported unit and valid planned date are required",code:"DEMO_SHIPMENT_INVALID",demo:true},400);
    if(rows("shipments").some((x:any)=>x.project_id===p.id&&x.shipment_code===code))return send(res,{error:"Shipment code already exists in Project",code:"DEMO_SHIPMENT_CONFLICT",demo:true},409);
    const shipment={id:nextDemoId("SHIPMENT"),project_id:p.id,shipment_code:code,quantity_mt:quantityMt,quantity_original:quantity,quantity_unit:unit,allocated_quantity_mt:0,status:"draft",planned_date:b.plannedDate||null,created_by:(req as any).user.id,created_at:now(),updated_at:now(),source:"manual_trial_synthetic",demo:true};
    rows("shipments").unshift(shipment);audit("shipment_created",req,p.id,shipment);touchDemoState();return send(res,{shipment,demo:true},201);
  });
  app.patch("/api/v1/shipments/:id", (req,res)=>{
    const shipment=rows("shipments").find((x:any)=>x.id===req.params.id);if(!shipment)return send(res,{error:"Shipment not found",demo:true},404);
    const p=project(req,res,"shipping.update",shipment.project_id);if(!p)return;
    const next=String(req.body?.status||"");const allowed:Record<string,string[]>={draft:["planned","cancelled"],planned:["cancelled"],cancelled:[]};
    if(!allowed[shipment.status]?.includes(next))return send(res,{error:"Invalid shipment state transition",code:"DEMO_SHIPMENT_TRANSITION_INVALID",demo:true},409);
    shipment.status=next;shipment.updated_at=now();audit("shipment_status_changed",req,p.id,shipment);touchDemoState();return send(res,{shipment,demo:true});
  });

  // Inventory and shipment allocation lifecycle
  app.get("/api/v1/inventory-lots", (req, res) => {
    if (!demoRequireAnyPermission(req, res, ["inventory.view","inventory.create","inventory.manage"])) return;
    const pid = String(req.query.projectId || ""); const allowed = new Set(((req as any).demo.session && state().projects.filter((p: any) => canDemoUserAccessProject((req as any).demo.session,p)).map((p: any)=>p.id)) || []);
    return send(res, { inventoryLots: rows("inventoryLots").filter((x: any) => allowed.has(x.project_id) && (!pid || x.project_id === pid)), demo: true });
  });
  app.post("/api/v1/inventory-lots", (req, res) => {
    const p = project(req, res, "inventory.create"); if (!p) return;
    const b = req.body || {}, quantity = qty(b.quantityMt ?? b.quantity);
    if (!validText(b.lotCode || b.code, 2, 80) || quantity === null) return send(res, { error: "Lot code and positive quantity are required", code: "DEMO_LOT_INVALID", demo: true }, 400);
    const code = String(b.lotCode || b.code).trim();
    if (rows("inventoryLots").some((x: any) => x.project_id === p.id && x.lot_code === code)) return send(res, { error: "Lot code already exists in Project", code: "DEMO_LOT_CONFLICT", demo: true }, 409);
    const lot = { id: nextDemoId("LOT"), project_id: p.id, lot_code: code, pks_id: b.pksId || null, product_code: b.productCode || "PKE", quantity_mt: quantity, available_quantity_mt: quantity, status: "available", source: "manual_trial_synthetic", created_by: (req as any).user.id, created_at: now(), updated_at: now(), demo: true };
    rows("inventoryLots").unshift(lot); audit("inventory_lot_created", req, p.id, lot); touchDemoState(); return send(res, { inventoryLot: lot, demo: true }, 201);
  });
  app.post("/api/v1/inventory-movements", (req, res) => {
    const p = project(req, res, "inventory.update"); if (!p) return;
    const b=req.body||{}, lot=rows("inventoryLots").find((x:any)=>x.id===String(b.lotId||b.lot_id||"")&&x.project_id===p.id), quantity=qty(b.quantityMt??b.quantity);
    const type=String(b.movementType||b.type||"");
    if(!lot||quantity===null||!["receipt","transfer_in","transfer_out","adjustment_in","adjustment_out"].includes(type))return send(res,{error:"Valid lot, positive quantity and movement type are required",code:"DEMO_MOVEMENT_INVALID",demo:true},400);
    if(["transfer_out","adjustment_out"].includes(type)&&Number(lot.available_quantity_mt)<quantity)return send(res,{error:"Insufficient available lot quantity",code:"DEMO_INVENTORY_INSUFFICIENT",demo:true},409);
    if(["transfer_out","adjustment_out"].includes(type)){lot.available_quantity_mt-=quantity;lot.quantity_mt-=quantity;} else {lot.available_quantity_mt+=quantity;lot.quantity_mt+=quantity;}
    const movement={id:nextDemoId("MOVEMENT"),project_id:p.id,lot_id:lot.id,movement_type:type,quantity_mt:quantity,reference:String(b.reference||""),reason:String(b.reason||""),actor_user_id:(req as any).user.id,occurred_at:now(),source:"manual_trial_synthetic",demo:true};
    rows("inventoryMovements").unshift(movement);audit("inventory_movement_recorded",req,p.id,movement);touchDemoState();return send(res,{inventoryMovement:movement,inventoryLot:lot,demo:true},201);
  });
  app.get("/api/v1/inventory-reservations", (req,res)=>{if(!demoRequireAnyPermission(req,res,["inventory.view","inventory.manage"]))return;const pid=String(req.query.projectId||"");const allowed=new Set(state().projects.filter((p:any)=>canDemoUserAccessProject((req as any).demo.session,p)).map((p:any)=>p.id));return send(res,{inventoryReservations:rows("inventoryReservations").filter((x:any)=>allowed.has(x.project_id)&&(!pid||x.project_id===pid)),demo:true});});
  app.post("/api/v1/inventory-reservations", (req,res)=>{
    const p=project(req,res,"inventory.reserve");if(!p)return;const b=req.body||{},lot=rows("inventoryLots").find((x:any)=>x.id===b.lotId&&x.project_id===p.id),quantity=qty(b.quantityMt??b.quantity);
    if(!lot||lot.status==="held"||quantity===null||quantity>Number(lot.available_quantity_mt))return send(res,{error:"Reservation requires an available, non-held lot and sufficient quantity",code:"DEMO_RESERVATION_INVALID",demo:true},409);
    lot.available_quantity_mt-=quantity;const r={id:nextDemoId("RESERVATION"),project_id:p.id,lot_id:lot.id,quantity_mt:quantity,status:"reserved",reserved_by:(req as any).user.id,created_at:now(),demo:true};rows("inventoryReservations").unshift(r);audit("inventory_reserved",req,p.id,r);touchDemoState();return send(res,{inventoryReservation:r,inventoryLot:lot,demo:true},201);
  });
  app.get("/api/v1/inventory-holds", (req,res)=>{if(!demoRequireAnyPermission(req,res,["inventory.view","inventory.manage"]))return;const allowed=new Set(state().projects.filter((p:any)=>canDemoUserAccessProject((req as any).demo.session,p)).map((p:any)=>p.id));return send(res,{inventoryHolds:rows("inventoryHolds").filter((x:any)=>allowed.has(x.project_id)),demo:true});});
  app.post("/api/v1/inventory-holds", (req,res)=>{
    const p=project(req,res,"inventory.hold");if(!p)return;const b=req.body||{},lot=rows("inventoryLots").find((x:any)=>x.id===b.lotId&&x.project_id===p.id),reason=String(b.reason||"").trim();
    if(!lot||reason.length<5)return send(res,{error:"A valid lot and hold reason are required",code:"DEMO_HOLD_INVALID",demo:true},400);
    if(lot.status==="held")return send(res,{error:"Lot already held",code:"DEMO_LOT_ALREADY_HELD",demo:true},409);
    lot.status="held";const h={id:nextDemoId("HOLD"),project_id:p.id,lot_id:lot.id,reason,status:"active",created_by:(req as any).user.id,created_at:now(),demo:true};rows("inventoryHolds").unshift(h);audit("inventory_hold_created",req,p.id,h);touchDemoState();return send(res,{inventoryHold:h,inventoryLot:lot,demo:true},201);
  });
  app.get("/api/v1/shipment-allocations", (req,res)=>{if(!demoRequireAnyPermission(req,res,["shipping.view","shipment.view","inventory.view"]))return;const allowed=new Set(state().projects.filter((p:any)=>canDemoUserAccessProject((req as any).demo.session,p)).map((p:any)=>p.id));const pid=String(req.query.projectId||"");return send(res,{shipmentAllocations:rows("shipmentAllocations").filter((x:any)=>allowed.has(x.project_id)&&(!pid||x.project_id===pid)),demo:true});});
  app.post("/api/v1/shipment-allocations", (req,res)=>{
    const p=project(req,res,["shipping.update","inventory.reserve"]);if(!p)return;const b=req.body||{},lot=rows("inventoryLots").find((x:any)=>x.id===b.lotId&&x.project_id===p.id),shipmentId=String(b.shipmentId||b.shipment_id||""),shipment=rows("shipments").find((x:any)=>x.id===shipmentId&&x.project_id===p.id),quantity=qty(b.quantityMt??b.quantity);
    if(!lot||lot.status==="held"||!shipment||shipment.status==="cancelled"||quantity===null||quantity>Number(lot.available_quantity_mt))return send(res,{error:"Allocation requires an available same-Project lot, active shipment and sufficient quantity",code:"DEMO_ALLOCATION_INVALID",demo:true},409);
    const existing=rows("shipmentAllocations").filter((x:any)=>x.shipment_id===shipmentId&&x.status==="allocated").reduce((n:number,x:any)=>n+Number(x.quantity_mt),0);
    if(existing+quantity>Number(shipment.quantity_mt))return send(res,{error:"Allocation exceeds shipment quantity",code:"DEMO_ALLOCATION_EXCEEDS_SHIPMENT",demo:true},409);
    const allocation={id:nextDemoId("ALLOCATION"),project_id:p.id,lot_id:lot.id,shipment_id:shipmentId,quantity_mt:quantity,status:"allocated",created_by:(req as any).user.id,created_at:now(),demo:true};
    lot.available_quantity_mt-=quantity;rows("shipmentAllocations").unshift(allocation);shipment.allocated_quantity_mt=existing+quantity;shipment.status=shipment.allocated_quantity_mt>=shipment.quantity_mt?"allocated":"partially_allocated";audit("shipment_allocation_created",req,p.id,allocation,{previousAllocated:existing});touchDemoState();return send(res,{shipmentAllocation:allocation,inventoryLot:lot,demo:true},201);
  });
  app.patch("/api/v1/shipment-allocations/:id", (req,res)=>{
    const a=rows("shipmentAllocations").find((x:any)=>x.id===req.params.id);if(!a)return send(res,{error:"Allocation not found",demo:true},404);const p=project(req,res,["shipping.update","inventory.reserve"],a.project_id);if(!p)return;
    const status=String(req.body?.status||"");if(!["released","cancelled"].includes(status))return send(res,{error:"Only release or cancel is supported",demo:true},400);if(a.status!=="allocated")return send(res,{error:"Allocation is not active",demo:true},409);
    const lot=rows("inventoryLots").find((x:any)=>x.id===a.lot_id);if(lot)lot.available_quantity_mt+=Number(a.quantity_mt);const shipment=rows("shipments").find((x:any)=>x.id===a.shipment_id);if(shipment){shipment.allocated_quantity_mt=Math.max(0,Number(shipment.allocated_quantity_mt||0)-Number(a.quantity_mt));shipment.status=shipment.allocated_quantity_mt===0?"draft":"partially_allocated";}a.status=status;a.updated_at=now();audit("shipment_allocation_"+status,req,p.id,a);touchDemoState();return send(res,{shipmentAllocation:a,demo:true});
  });

  // Finance and accounting are synthetic ledgers only. Payment execution remains fail-closed.
  app.get("/api/v1/fx-rates", (req,res)=>{if(!demoRequireAnyPermission(req,res,["finance.view","finance.manage"]))return;return send(res,{fxRates:rows("fxRates"),demo:true});});
  app.post("/api/v1/fx-rates", (req,res)=>{if(!demoRequireAnyPermission(req,res,["finance.manage"]))return;const b=req.body||{},ccy=String(b.currencyCode||b.currency_code||"").toUpperCase(),rate=Number(b.rate);if(!/^[A-Z]{3}$/.test(ccy)||!Number.isFinite(rate)||rate<=0||!Number.isFinite(Date.parse(b.effectiveAt||b.effective_at||now())))return send(res,{error:"Currency, positive rate and effective date required",demo:true},400);const x={id:nextDemoId("FX-RATE"),currency_code:ccy,rate,effective_at:b.effectiveAt||b.effective_at||now(),source:"manual_trial_synthetic",created_by:(req as any).user.id,created_at:now(),demo:true};rows("fxRates").unshift(x);audit("fx_rate_created",req,null,x);touchDemoState();return send(res,{fxRate:x,demo:true},201);});
  app.get("/api/v1/fx-exposure", (req,res)=>{if(!demoRequireAnyPermission(req,res,["finance.view"]))return;const allowed=new Set(state().projects.filter((p:any)=>canDemoUserAccessProject((req as any).demo.session,p)).map((p:any)=>p.id));return send(res,{fxExposure:rows("fxExposure").filter((x:any)=>allowed.has(x.project_id)),demo:true});});
  app.post("/api/v1/fx-exposure", (req,res)=>{const p=project(req,res,"finance.manage");if(!p)return;const b=req.body||{},ccy=String(b.currencyCode||"").toUpperCase(),amount=Number(b.amount);if(!/^[A-Z]{3}$/.test(ccy)||!Number.isFinite(amount)||amount===0)return send(res,{error:"Currency and non-zero exposure amount required",demo:true},400);const x={id:nextDemoId("FX-EXPOSURE"),project_id:p.id,currency_code:ccy,amount,exposure_type:b.exposureType||"commercial",due_date:b.dueDate||null,created_by:(req as any).user.id,created_at:now(),demo:true};rows("fxExposure").unshift(x);audit("fx_exposure_created",req,p.id,x);touchDemoState();return send(res,{fxExposure:x,demo:true},201);});
  app.get("/api/v1/journal-entries", (req,res)=>{if(!demoRequireAnyPermission(req,res,["accounting.view","finance.view"]))return;const allowed=new Set(state().projects.filter((p:any)=>canDemoUserAccessProject((req as any).demo.session,p)).map((p:any)=>p.id));return send(res,{journalEntries:rows("journalEntries").filter((x:any)=>!x.project_id||allowed.has(x.project_id)),demo:true});});
  app.post("/api/v1/journal-entries", (req,res)=>{const p=project(req,res,"accounting.create");if(!p)return;const b=req.body||{};if(!validText(b.description,3,500)||!validText(b.reference||"SIM",2,100))return send(res,{error:"Journal description and reference required",demo:true},400);const x={id:nextDemoId("JOURNAL"),project_id:p.id,reference:b.reference||"SIM",description:b.description.trim(),status:"draft",currency_code:String(b.currencyCode||"IDR").toUpperCase(),created_by:(req as any).user.id,created_at:now(),demo:true};rows("journalEntries").unshift(x);audit("journal_entry_created",req,p.id,x);touchDemoState();return send(res,{journalEntry:x,demo:true},201);});
  app.post("/api/v1/journal-lines", (req,res)=>{if(!demoRequireAnyPermission(req,res,["accounting.create"]))return;const b=req.body||{},entry=rows("journalEntries").find((x:any)=>x.id===b.journalEntryId);if(!entry)return send(res,{error:"Journal entry not found",demo:true},404);const debit=Number(b.debit||0),credit=Number(b.credit||0);if(!validText(b.accountCode,2,40)||!Number.isFinite(debit)||!Number.isFinite(credit)||debit<0||credit<0||((debit>0)===(credit>0)))return send(res,{error:"Journal line must have one positive debit or credit",demo:true},400);const line={id:nextDemoId("JOURNAL-LINE"),journal_entry_id:entry.id,account_code:b.accountCode,debit,credit,memo:b.memo||null,created_at:now(),demo:true};rows("journalLines").push(line);entry.updated_at=now();audit("journal_line_created",req,entry.project_id,line);touchDemoState();return send(res,{journalLine:line,demo:true},201);});
  app.post("/api/v1/journal-entries/:id/lines", (req,res)=>{
    if(!demoRequireAnyPermission(req,res,["accounting.create"]))return;
    const b=req.body||{},entry=rows("journalEntries").find((x:any)=>x.id===req.params.id);
    if(!entry)return send(res,{error:"Journal entry not found",demo:true},404);
    b.projectId=entry.project_id;
    if(!demoRequireProjectPermission(req,res,"accounting.create"))return;
    const debit=Number(b.debit||0),credit=Number(b.credit||0);
    if(!validText(b.accountCode,2,40)||!Number.isFinite(debit)||!Number.isFinite(credit)||debit<0||credit<0||((debit>0)===(credit>0)))return send(res,{error:"Journal line must have one positive debit or credit",demo:true},400);
    const line={id:nextDemoId("JOURNAL-LINE"),journal_entry_id:entry.id,account_code:b.accountCode,debit,credit,memo:b.memo||null,created_at:now(),demo:true};
    rows("journalLines").push(line);entry.updated_at=now();audit("journal_line_created",req,entry.project_id,line);touchDemoState();
    return send(res,{journalLine:line,demo:true},201);
  });
  app.post("/api/v1/journal-entries/:id/post", (req,res)=>{if(!demoRequireAnyPermission(req,res,["accounting.post"]))return;const entry=rows("journalEntries").find((x:any)=>x.id===req.params.id);if(!entry)return send(res,{error:"Journal entry not found",demo:true},404);if(entry.status!=="draft")return send(res,{error:"Only draft journal entries can be posted",demo:true},409);const lines=rows("journalLines").filter((x:any)=>x.journal_entry_id===entry.id),debit=lines.reduce((n:number,x:any)=>n+x.debit,0),credit=lines.reduce((n:number,x:any)=>n+x.credit,0);if(lines.length<2||Math.abs(debit-credit)>0.0001)return send(res,{error:"Journal must contain at least two balanced lines",code:"DEMO_JOURNAL_UNBALANCED",debit,credit,demo:true},409);entry.status="posted";entry.posted_by=(req as any).user.id;entry.posted_at=now();audit("journal_entry_posted",req,entry.project_id,entry,{debit,credit});touchDemoState();return send(res,{journalEntry:entry,debit,credit,demo:true});});
  app.get("/api/v1/rab", (req,res)=>{if(!demoRequireAnyPermission(req,res,["view_rab","finance.view"]))return;const allowed=new Set(state().projects.filter((p:any)=>canDemoUserAccessProject((req as any).demo.session,p)).map((p:any)=>p.id));return send(res,{rab:rows("rab").filter((x:any)=>allowed.has(x.project_id)),demo:true});});
  app.post("/api/v1/rab", (req,res)=>{const p=project(req,res,"finance.manage");if(!p)return;const b=req.body||{},amount=qty(b.amount);if(!validText(b.code,2,80)||!validText(b.description,3,300)||amount===null)return send(res,{error:"RAB code, description and positive amount required",demo:true},400);const x={id:nextDemoId("RAB"),project_id:p.id,code:b.code.trim(),description:b.description.trim(),amount,currency_code:String(b.currencyCode||"IDR").toUpperCase(),status:"draft",created_by:(req as any).user.id,created_at:now(),demo:true};rows("rab").unshift(x);audit("rab_created",req,p.id,x);touchDemoState();return send(res,{rab:x,demo:true},201);});
  app.get("/api/v1/chart-of-accounts", (req,res)=>{if(!demoRequireAnyPermission(req,res,["accounting.view"]))return;return send(res,{accounts:rows("chartOfAccounts"),demo:true});});
  app.post("/api/v1/chart-of-accounts", (req,res)=>{if(!demoRequireAnyPermission(req,res,["accounting.manage"]))return;const b=req.body||{};if(!validText(b.code,2,40)||!validText(b.name,2,160)||!["asset","liability","equity","revenue","expense"].includes(String(b.accountType)))return send(res,{error:"Account code, name and valid account type required",demo:true},400);if(rows("chartOfAccounts").some((x:any)=>x.code===b.code))return send(res,{error:"Account code exists",demo:true},409);const x={id:nextDemoId("ACCOUNT"),code:b.code,name:b.name,account_type:b.accountType,is_active:true,created_at:now(),demo:true};rows("chartOfAccounts").push(x);audit("chart_of_accounts_created",req,null,x);touchDemoState();return send(res,{account:x,demo:true},201);});

  // Report scheduling records jobs only; actual file generation remains explicitly unavailable.
  app.get("/api/v1/reports/export/projects", (req,res)=>{if(!demoRequireAnyPermission(req,res,["reports.view","report.view"]))return;const allowed=new Set(state().projects.filter((p:any)=>canDemoUserAccessProject((req as any).demo.session,p)).map((p:any)=>p.id));return send(res,{projects:state().projects.filter((p:any)=>allowed.has(p.id)).map((p:any)=>({id:p.id,name:p.name,status:p.status})),demo:true});});
  app.get("/api/v1/reports/schedules", (req,res)=>{if(!demoRequireAnyPermission(req,res,["reports.view","reports.create"]))return;return send(res,{schedules:rows("reportSchedules").filter((x:any)=>x.created_by_user_id===(req as any).user.id||(req as any).user.isAdmin),demo:true});});
  app.post("/api/v1/reports/schedules", (req,res)=>{if(!demoRequireAnyPermission(req,res,["reports.create"]))return;const b=req.body||{};if(!validText(b.template||b.templateId,2,100)||!validText(b.cron,5,100)||String(b.cron).trim().split(" ").filter(Boolean).length!==5||String(b.cron).trim().split(" ").filter(Boolean).some((field:string)=>!/^[0-9*/,-]+$/.test(field)))return send(res,{error:"Report template and cron expression required",demo:true},400);const x={id:nextDemoId("REPORT-SCHEDULE"),template:b.template||b.templateId,cron:b.cron,project_id:b.projectId||null,created_by_user_id:(req as any).user.id,is_active:true,created_at:now(),demo:true};if(x.project_id&&!state().projects.some((p:any)=>p.id===x.project_id&&canDemoUserAccessProject((req as any).demo.session,p)))return send(res,{error:"Project not found",demo:true},404);rows("reportSchedules").unshift(x);audit("report_schedule_created",req,x.project_id,x);touchDemoState();return send(res,{schedule:x,demo:true},201);});
  app.post("/api/v1/reports/scheduler/run-due", (req,res)=>{if(!demoRequireAnyPermission(req,res,["reports.create"]))return;const due=rows("reportSchedules").filter((x:any)=>x.is_active);const created=due.map((s:any)=>{const r={id:nextDemoId("REPORT-RUN"),schedule_id:s.id,project_id:s.project_id,template:s.template,status:"queued",created_by_user_id:(req as any).user.id,note:"Synthetic scheduler execution record; no file generated.",created_at:now(),demo:true};rows("schedulerRuns").unshift(r);return r;});touchDemoState();return send(res,{runs:created,count:created.length,demo:true},202);});
  app.get("/api/v1/reports/scheduler/runs", (req,res)=>{if(!demoRequireAnyPermission(req,res,["reports.view","reports.create"]))return;return send(res,{runs:rows("schedulerRuns").filter((x:any)=>x.created_by_user_id===(req as any).user.id||(req as any).user.isAdmin),demo:true});});

  // Regulatory catalog is editable only as clearly unverified simulation data.
  app.get("/api/v1/regulatory-knowledge", (req,res)=>{if(!demoRequireAnyPermission(req,res,["compliance.view","documents.view"]))return;return send(res,{regulatoryKnowledge:rows("regulatorySources").filter((x:any)=>x.verification_status==="verified"),demo:true,note:"Only verified synthetic rule packs are returned."});});
  app.get("/api/v1/regulatory-sources", (req,res)=>{if(!demoRequireAnyPermission(req,res,["compliance.view","documents.view"]))return;return send(res,{regulatorySources:rows("regulatorySources"),demo:true});});
  app.post("/api/v1/regulatory-sources", (req,res)=>{if(!demoRequireAnyPermission(req,res,["compliance.assess"]))return;const b=req.body||{};if(!validText(b.title,3,200)||!validText(b.countryCode,2,2)||!validText(b.sourceUrl,10,1000)||!/^https:\/\//.test(b.sourceUrl))return send(res,{error:"Title, country code and HTTPS source URL required",demo:true},400);const x={id:nextDemoId("REG-SOURCE"),title:b.title.trim(),country_code:b.countryCode.toUpperCase(),source_url:b.sourceUrl,summary:String(b.summary||""),verification_status:"pending_review",verified_by:null,created_by:(req as any).user.id,created_at:now(),demo:true};rows("regulatorySources").unshift(x);audit("regulatory_source_submitted",req,null,x);touchDemoState();return send(res,{regulatorySource:x,demo:true},201);});
  app.post("/api/v1/compliance-check", (req,res)=>{if(!demoRequireAnyPermission(req,res,["documents.view","compliance.view"]))return;const requestedProjectId=String(req.body?.projectId||req.body?.project_id||req.query.projectId||"");if(!requestedProjectId){const result={id:nextDemoId("COMPLIANCE"),project_id:null,compliant:null,status:"requires_human_review",issues:[],checked_at:now(),checked_by:(req as any).user.id,disclaimer:"Project context was not supplied. Synthetic checklist evaluation only; human review is required.",demo:true};rows("complianceChecks").unshift(result);touchDemoState();return send(res,{complianceResult:result,demo:true});}const p=project(req,res,"documents.view",requestedProjectId);if(!p)return;const requirements=state().documentRequirements.filter((x:any)=>x.project_id===p.id);const docs=state().exportDocuments.filter((x:any)=>x.project_id===p.id);const issues=requirements.filter((r:any)=>r.is_required&&!docs.some((d:any)=>d.project_requirement_id===r.id&&d.status==="approved")).map((r:any)=>({requirementId:r.id,documentCode:r.document_code,issue:"Required document has no approved evidence"}));const result={id:nextDemoId("COMPLIANCE"),project_id:p.id,compliant:null,status:"requires_human_review",issues,rulePackStatus:"unverified_demo",documentEvidenceStatus:issues.length?"incomplete":"checklist_complete_unverified",checked_at:now(),checked_by:(req as any).user.id,disclaimer:"Synthetic checklist evaluation only. No verified regulatory rule pack or official clearance evidence is available; human compliance review is mandatory.",demo:true};rows("complianceChecks").unshift(result);audit("compliance_check_run",req,p.id,result);touchDemoState();return send(res,{complianceResult:result,demo:true});});
  app.get("/api/v1/country-packs", (req,res)=>{if(!demoRequireAnyPermission(req,res,["documents.view","compliance.view"]))return;return send(res,{countryPacks:rows("countryPacks").map((x:any)=>({...x,verification_status:"unverified_demo"})),demo:true,note:"Synthetic reference packs only; never treat as authoritative rules."});});

  // Document metadata lifecycle. Binary upload/download remains separate from metadata.
  app.get("/api/v1/export-document-types", (req,res)=>{if(!demoRequireAnyPermission(req,res,["documents.view","documents.manage"]))return;return send(res,{exportDocumentTypes:rows("exportDocumentTypes"),demo:true});});
  app.post("/api/v1/export-document-types", (req,res)=>{if(!demoRequireAnyPermission(req,res,["documents.manage"]))return;const b=req.body||{};if(!validText(b.code,2,50)||!validText(b.name,2,200))return send(res,{error:"Document type code and name required",demo:true},400);if(rows("exportDocumentTypes").some((x:any)=>x.code===b.code))return send(res,{error:"Document type code exists",demo:true},409);const x={id:nextDemoId("DOC-TYPE"),code:b.code,name:b.name,category:b.category||"export",created_at:now(),demo:true};rows("exportDocumentTypes").push(x);audit("export_document_type_created",req,null,x);touchDemoState();return send(res,{exportDocumentType:x,demo:true},201);});
  app.get("/api/v1/country-export-document-requirements", (req,res)=>{if(!demoRequireAnyPermission(req,res,["documents.view","compliance.view"]))return;return send(res,{countryExportDocumentRequirements:rows("countryExportDocumentRequirements"),demo:true});});
  app.post("/api/v1/country-export-document-requirements", (req,res)=>{if(!demoRequireAnyPermission(req,res,["documents.manage"]))return;const b=req.body||{};if(!validText(b.countryCode,2,2)||!validText(b.documentTypeId,2,100))return send(res,{error:"Country code and document type required",demo:true},400);const x={id:nextDemoId("COUNTRY-REQ"),country_code:b.countryCode.toUpperCase(),document_type_id:b.documentTypeId,is_required:b.isRequired!==false,verification_status:"unverified_demo",created_at:now(),demo:true};rows("countryExportDocumentRequirements").unshift(x);audit("country_document_requirement_created",req,null,x);touchDemoState();return send(res,{countryExportDocumentRequirement:x,demo:true},201);});
  app.post("/api/v1/project-export-document-requirements", (req,res)=>{const p=project(req,res,["documents.manage","documents.create","documents.update"]);if(!p)return;const b=req.body||{};if(!validText(b.documentCode,2,50)||!validText(b.documentName,2,200))return send(res,{error:"Document code and name required",demo:true},400);const x={id:nextDemoId("PROJECT-DOC-REQ"),project_id:p.id,country_code:p.export_country_code||null,document_code:b.documentCode,document_name:b.documentName,description:b.description||null,is_required:b.isRequired!==false,status:"pending",country_status:"unverified_demo",created_at:now(),demo:true};rows("documentRequirements").unshift(x);audit("project_document_requirement_created",req,p.id,x);touchDemoState();return send(res,{projectExportDocumentRequirement:x,demo:true},201);});
  app.post("/api/v1/project-export-documents", (req,res)=>{const p=project(req,res,["documents.create","documents.upload"]);if(!p)return;const b=req.body||{};const reqId=String(b.projectRequirementId||b.project_requirement_id||"");const requirement=state().documentRequirements.find((x:any)=>x.id===reqId&&x.project_id===p.id);if(!requirement||!validText(b.fileName||b.originalFilename,3,255)||!/^(?:SD|SIM)-[A-Z0-9._-]+$/i.test(String(b.fileName||b.originalFilename)))return send(res,{error:"A matching requirement and SD- or legacy SIM-prefixed synthetic filename are required",code:"DEMO_DOCUMENT_METADATA_INVALID",demo:true},400);const x={id:nextDemoId("EXPORT-DOC"),project_id:p.id,project_requirement_id:reqId,document_code:requirement.document_code,document_name:requirement.document_name,original_filename:b.fileName||b.originalFilename,mime_type:b.mimeType||"application/octet-stream",sha256_checksum:null,version_no:1,status:"uploaded",uploaded_by:(req as any).user.id,uploaded_at:now(),created_at:now(),updated_at:now(),binary_transfer_status:"not_uploaded_demo",demo:true};rows("exportDocuments").unshift(x);audit("project_document_metadata_created",req,p.id,x);touchDemoState();return send(res,{projectExportDocument:x,note:"Metadata only. No binary object has been uploaded.",demo:true},201);});
  app.patch("/api/v1/project-export-documents/:id", (req,res)=>{const d=rows("exportDocuments").find((x:any)=>x.id===req.params.id);if(!d)return send(res,{error:"Document not found",demo:true},404);const p=project(req,res,["documents.verify","documents.update"],d.project_id);if(!p)return;const status=String(req.body?.status||"");const transitions:Record<string,string[]>={uploaded:["in_review","rejected"],in_review:["approved","rejected","needs_correction"],needs_correction:["uploaded","in_review"],rejected:["uploaded"],approved:["expired"]};if(status&&!transitions[d.status]?.includes(status))return send(res,{error:"Invalid document state transition",code:"DEMO_DOCUMENT_TRANSITION_INVALID",demo:true},409);if(status==="rejected"&&!validText(req.body?.notes,3,1000))return send(res,{error:"Rejection reason required",demo:true},400);if(status){d.status=status;d.reviewed_by=(req as any).user.id;d.reviewed_at=now();}if(req.body?.notes!==undefined)d.notes=req.body.notes;d.updated_at=now();audit("project_document_status_changed",req,p.id,d,{status});touchDemoState();return send(res,{projectExportDocument:d,demo:true});});

  // Truck trip creation uses existing assigned synthetic personas only.
  app.post("/api/v1/truck-trips", (req,res)=>{const p=project(req,res,"dispatch.create");if(!p)return;const b=req.body||{};const quantity=qty(b.plannedQuantity??b.planned_quantity);const driver=listDemoUsers().find((u:any)=>u.id===b.driverUserId&&u.role==="driver"),transporter=listDemoUsers().find((u:any)=>u.id===b.transporterUserId&&u.role==="transporter"),warehouse=listDemoUsers().find((u:any)=>u.id===b.warehouseUserId&&u.role==="warehouse_manager"),warehouseOfficer=listDemoUsers().find((u:any)=>u.id===b.warehouseOfficerUserId&&u.role==="warehouse_officer"),unit=String(b.unit||"MT").toUpperCase();if(quantity===null||!driver||!transporter||(b.warehouseUserId&&!warehouse)||(b.warehouseOfficerUserId&&!warehouseOfficer)||!["MT","KG"].includes(unit))return send(res,{error:"Positive planned quantity, supported unit and valid synthetic driver/transporter/warehouse personas are required",code:"DEMO_TRIP_INVALID",demo:true},400);const trip={id:nextDemoId("TRIP"),project_id:p.id,trip_code:"SD-TRIP-"+String(rows("truckTrips").length+1).padStart(3,"0"),transporter_user_id:transporter.id,driver_user_id:driver.id,warehouse_user_id:warehouse?.id||null,warehouse_officer_user_id:warehouseOfficer?.id||null,status:"assigned",vehicle_registration:String(b.vehicleRegistration||"SD-VEHICLE"),origin_label:String(b.origin||"Synthetic origin"),destination_label:String(b.destination||"Synthetic warehouse"),planned_quantity:quantity,quantity_unit:String(b.unit||"MT").toUpperCase(),created_by:(req as any).user.id,created_at:now(),updated_at:now(),source:"manual_trial_synthetic",demo:true};rows("truckTrips").unshift(trip);audit("truck_trip_created",req,p.id,trip);touchDemoState();return send(res,{truckTrip:trip,demo:true},201);});
  // Contract amendment is versioned and scoped to the Project's Buyer/PM context.
  app.patch("/api/v1/contracts/:id", (req,res)=>{
    const contract=state().contracts.find((x:any)=>x.id===req.params.id);
    if(!contract)return send(res,{error:"Contract not found",demo:true},404);
    const p=state().projects.find((x:any)=>x.contract_id===contract.id||state().contractPrograms.some((cp:any)=>cp.id===x.contract_program_id&&cp.contract_id===contract.id));
    if(!p)return send(res,{error:"Contract has no linked Project scope",demo:true},409);
    if(!project(req,res,"manage_contract_programs",p.id))return;
    const b=req.body||{},before={code:contract.code,name:contract.name,start_date:contract.start_date,end_date:contract.end_date,is_active:contract.is_active};
    const name=b.name===undefined?contract.name:String(b.name).trim(),start=b.startDate===undefined?contract.start_date:String(b.startDate),end=b.endDate===undefined?contract.end_date:(String(b.endDate||"").trim()||null);
    if(!validText(name,2,200)||!Number.isFinite(Date.parse(start))||(end&&(!Number.isFinite(Date.parse(end))||Date.parse(end)<Date.parse(start))))return send(res,{error:"Invalid contract name or date range",code:"DEMO_CONTRACT_INVALID",demo:true},400);
    contract.name=name;contract.start_date=start;contract.end_date=end;if(typeof b.isActive==="boolean")contract.is_active=b.isActive;contract.updated_at=now();
    audit("contract_updated",req,p.id,contract,{before,after:{name,start_date:start,end_date:end,is_active:contract.is_active}});touchDemoState();
    return send(res,{contract,demo:true});
  });

  // Report audit export is a JSON evidence response; no binary file is fabricated.
  app.post("/api/v1/reports/export/audit", (req,res)=>{
    if(!demoRequireAnyPermission(req,res,["audit.view","reports.view"]))return;
    const allowed=new Set(state().projects.filter((p:any)=>canDemoUserAccessProject((req as any).demo.session,p)).map((p:any)=>p.id));
    const events=state().events.filter((e:any)=>!e.project_id||allowed.has(e.project_id));
    const exportRecord={id:nextDemoId("AUDIT-EXPORT"),format:"application/json",record_count:events.length,created_by:(req as any).user.id,created_at:now(),binary_file_created:false,demo:true};
    rows("auditExports").unshift(exportRecord);audit("audit_export_generated",req,null,exportRecord,{recordCount:events.length});touchDemoState();
    return send(res,{export:exportRecord,events,demo:true,note:"Structured JSON evidence only; no downloadable binary file was created."},200);
  });

  // Workflow definitions are drafts only. Running external side effects is deliberately excluded.
  app.post("/api/v1/workflows", (req,res)=>{
    if(!demoRequireAnyPermission(req,res,["project.configuration.manage"]))return;
    const b=req.body||{},projectId=String(b.projectId||b.project_id||"");
    if(projectId&&!project(req,res,"project.configuration.manage",projectId))return;
    if(!validText(b.name,3,160))return send(res,{error:"Workflow name is required",demo:true},400);
    const steps=Array.isArray(b.steps)?b.steps:[];
    if(steps.length>50||steps.some((x:any)=>!validText(x?.name,2,100)))return send(res,{error:"Workflow steps must be a list of named steps (maximum 50)",demo:true},400);
    const workflow={id:nextDemoId("WORKFLOW"),project_id:projectId||null,name:b.name.trim(),description:String(b.description||""),status:"draft",steps:steps.map((x:any,i:number)=>({id:`SD-STEP-${i+1}`,name:x.name.trim(),status:"pending"})),created_by:(req as any).user.id,created_at:now(),updated_at:now(),source:"manual_trial_synthetic",demo:true};
    rows("workflowDefinitions").unshift(workflow);audit("workflow_definition_created",req,projectId||null,workflow);touchDemoState();
    return send(res,{workflow,demo:true},201);
  });

  // Receipt correction/reversal is an independent review action, never self-approved.
  app.patch("/api/v1/warehouse-receipts/:id", (req,res)=>{
    const receipt=state().warehouseReceipts.find((x:any)=>x.id===req.params.id);
    if(!receipt)return send(res,{error:"Warehouse receipt not found",demo:true},404);
    if(!project(req,res,"verify_checkpoints",receipt.project_id))return;
    const user=(req as any).user,action=String(req.body?.action||""),reason=String(req.body?.reason||"").trim();
    if(user?.role!=="checker"&&user?.role!=="platform_admin"&&user?.isAdmin!==true)return send(res,{error:"Independent Checker review required",code:"DEMO_RECEIPT_REVIEWER_REQUIRED",demo:true},403);
    if(user.id===receipt.received_by)return send(res,{error:"Receipt creator cannot review or reverse own receipt",code:"DEMO_MAKER_CHECKER_VIOLATION",demo:true},409);
    if(!["confirm","reverse"].includes(action)||reason.length<5)return send(res,{error:"Confirm/reverse action and reason are required",demo:true},400);
    if(!["requires_review","received"].includes(receipt.status))return send(res,{error:"Receipt is not eligible for review",demo:true},409);
    const before=receipt.status;receipt.status=action==="confirm"?"received":"reversed";receipt.reviewed_by=user.id;receipt.reviewed_at=now();receipt.review_reason=reason;
    const trip=state().truckTrips.find((x:any)=>x.id===receipt.trip_id);if(trip){trip.status=action==="confirm"?"received":"receipt_reversed";trip.updated_at=now();}
    audit("warehouse_receipt_"+action,req,receipt.project_id,receipt,{before,after:receipt.status,reason});touchDemoState();
    return send(res,{warehouseReceipt:receipt,truckTrip:trip,demo:true});
  });

  // Session revocation is limited to Platform Admin and known in-memory demo tokens.
  app.post("/api/v1/auth/revoke-session", (req,res)=>{
    if((req as any).user?.role!=="platform_admin")return send(res,{error:"Platform Admin role required",code:"DEMO_PLATFORM_ADMIN_REQUIRED",demo:true},403);
    const token=String(req.body?.sessionToken||"").trim();
    if(!token)return send(res,{error:"A target demo session token is required",code:"DEMO_SESSION_TOKEN_REQUIRED",demo:true},400);
    const revoked=revokeDemoSession(token);
    if(!revoked)return send(res,{error:"Demo session not found or already revoked",code:"DEMO_SESSION_NOT_FOUND",demo:true},404);
    audit("demo_session_revoked",req,null,{id:"redacted"},{target:"synthetic_session"});touchDemoState();
    return send(res,{revoked:true,demo:true});
  });

  app.get("/api/v1/notifications/providers", (req,res)=>{
    if(!demoRequireAnyPermission(req,res,["notifications.view","project.view"]))return;
    return send(res,{providers:[],deliveryAvailable:false,status:"disabled_in_demo",note:"External notification delivery is not connected in Manual Trial; in-app synthetic notifications remain available."});
  });

  // Synthetic review stamps never certify regulatory validity or customs clearance.
  app.patch("/api/v1/regulatory-sources/:id", (req,res)=>{
    if((req as any).user?.role!=="platform_admin"&&!demoRequireAnyPermission(req,res,["compliance.assess"]))return;
    const source=rows("regulatorySources").find((x:any)=>x.id===req.params.id);
    if(!source)return send(res,{error:"Regulatory source not found",demo:true},404);
    const user=(req as any).user,decision=String(req.body?.decision||""),reason=String(req.body?.reason||"").trim();
    if(user.id===source.created_by)return send(res,{error:"Source submitter cannot review own source",code:"DEMO_MAKER_CHECKER_VIOLATION",demo:true},409);
    if(!["reviewed_unverified","rejected"].includes(decision)||reason.length<5)return send(res,{error:"Independent review decision and reason are required; Manual Trial cannot mark a source authoritative",code:"DEMO_REGULATORY_REVIEW_INVALID",demo:true},400);
    source.verification_status=decision;source.reviewed_by=user.id;source.reviewed_at=now();source.review_reason=reason;
    audit("regulatory_source_"+decision,req,null,source);touchDemoState();
    return send(res,{regulatorySource:source,note:"Synthetic review only. This source remains non-authoritative and is excluded from verified regulatory knowledge.",demo:true});
  });
  app.post("/api/v1/compliance-check/:id/review", (req,res)=>{
    if((req as any).user?.role!=="platform_admin"&&!demoRequireAnyPermission(req,res,["compliance.assess"]))return;
    const result=rows("complianceChecks").find((x:any)=>x.id===req.params.id);
    if(!result)return send(res,{error:"Compliance check not found",demo:true},404);
    const user=(req as any).user,decision=String(req.body?.decision||""),reason=String(req.body?.reason||"").trim();
    if(user.id===result.checked_by)return send(res,{error:"Compliance assessor cannot review own check",code:"DEMO_MAKER_CHECKER_VIOLATION",demo:true},409);
    if(!["accepted","rejected"].includes(decision)||reason.length<5)return send(res,{error:"Independent review decision and reason are required",demo:true},400);
    result.review_status="reviewed_synthetic";result.review_decision=decision;result.reviewed_by=user.id;result.reviewed_at=now();result.review_reason=reason;
    audit("compliance_check_reviewed",req,result.project_id,result);touchDemoState();
    return send(res,{complianceResult:result,note:"Synthetic review evidence only; this does not constitute regulatory clearance.",demo:true});
  });

  app.get("/api/v1/audit/privileged-actions", (req,res)=>{
    if(!demoRequireAnyPermission(req,res,["audit.view"]))return;
    const allowed=new Set(state().projects.filter((p:any)=>canDemoUserAccessProject((req as any).demo.session,p)).map((p:any)=>p.id));
    return send(res,{auditEvents:rows("events").filter((e:any)=>!e.project_id||allowed.has(e.project_id)),demo:true,readOnly:true});
  });
  app.post("/api/v1/audit/privileged-actions", (req,res)=>{
    if((req as any).user?.role!=="platform_admin")return send(res,{error:"Platform Admin role required",code:"DEMO_PLATFORM_ADMIN_REQUIRED",demo:true},403);
    const b=req.body||{},action=String(b.action||""),reason=String(b.reason||"").trim();
    if(!validText(action,3,100)||reason.length<5)return send(res,{error:"Action code and administrative reason are required",code:"DEMO_AUDIT_EVENT_INVALID",demo:true},400);
    const projectId=String(b.projectId||"")||null;
    if(projectId&&!project(req,res,"audit.view",projectId))return;
    const event={id:nextDemoId("PRIV-AUDIT"),event_type:"privileged_action",project_id:projectId,action,reason,actor_user_id:(req as any).user.id,entity_type:String(b.entityType||"platform"),entity_id:b.entityId||null,occurred_at:now(),source:"manual_trial_synthetic",demo:true};
    rows("events").unshift(event);touchDemoState();return send(res,{auditEvent:event,demo:true},201);
  });

}
