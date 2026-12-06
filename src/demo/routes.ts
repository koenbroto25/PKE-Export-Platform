import type { Express, Request, Response } from "express";
import { getDemoState, resetDemoState, nextDemoId, touchDemoState, demoPermissionsForRole, visibleDemoProjects, canDemoUserAccessProject, isDemoPmAppointed, listDemoUsers } from "./store.ts";
import { CANONICAL_ROLE_TEMPLATES, listProjectRoleTemplates, getUnknownRolePermissionCodes } from "../role-catalogue.ts";
import { demoRequireAuth, demoRequireAdmin, demoRequireProjectPermission, demoRequireAnyPermission, registerDemoAuthRoutes } from "./auth.ts";
import { registerDemoWorkflowRoutes } from "./workflow-routes.ts";
import { registerDemoPartnerFinanceRoutes } from "./partner-finance-routes.ts";

function ok(res: Response, body: any) { return res.json(body); }
function created(res: Response, body: any) { return res.status(201).json(body); }
function notInDemo(res: Response, feature: string) {
  return res.status(501).json({ error: "NOT AVAILABLE IN DEMO", code: "DEMO_NOT_AVAILABLE", feature, demo: true });
}

function projectById(id: string) {
  return getDemoState().projects.find((p: any) => p.id === id);
}
function normalizeDemoSettlementUnit(value:any):string|null {
  const raw=String(value||"").trim().toLowerCase();
  const units:Record<string,string>={mt:"MT",kg:"KG",ton:"Ton",t:"T",shipment:"Shipment",tranche:"Tranche"};
  return units[raw]||null;
}
function isValidDemoHttpsUrl(value:string):boolean {
  try { const url=new URL(value); return url.protocol==="https:"&&!!url.hostname; } catch { return false; }
}

function visibleDemoContractPrograms(session:any, projectId?:string) {
  const visibleProjects=visibleDemoProjects(session).filter((p:any)=>!projectId||p.id===projectId);
  const allowedProgramIds=new Set(visibleProjects.map((p:any)=>p.contract_program_id).filter(Boolean));
  const allowedProjectIds=new Set(visibleProjects.map((p:any)=>p.id));
  return getDemoState().contractPrograms.filter((program:any)=>
    allowedProgramIds.has(program.id)||allowedProjectIds.has(program.project_id)
  );
}

function visibleDemoContracts(session:any, projectId?:string) {
  const visibleProjects=visibleDemoProjects(session).filter((p:any)=>!projectId||p.id===projectId);
  const state=getDemoState();
  const isSupplier=session?.role==="supplier";
  const allowedContractIds=new Set(visibleProjects.flatMap((p:any)=>{
    const program=state.contractPrograms.find((x:any)=>x.id===p.contract_program_id);
    return [p.contract_id,isSupplier?null:program?.contract_id].filter(Boolean);
  }));
  const allowedBuyerIds=new Set(visibleProjects.flatMap((p:any)=>{
    const program=state.contractPrograms.find((x:any)=>x.id===p.contract_program_id);
    return isSupplier?[]:[p.buyer_id,program?.buyer_id].filter(Boolean);
  }));
  const allowedProjectIds=new Set(visibleProjects.map((p:any)=>p.id));
  return state.contracts.filter((contract:any)=>
    allowedContractIds.has(contract.id)||allowedBuyerIds.has(contract.buyer_id)||allowedProjectIds.has(contract.project_id)
  );
}

function demoNotificationProjection(n:any,userId:string,external=false) {
  const read=Array.isArray(n.read_by)&&n.read_by.includes(userId);
  const readAt=n.read_at_by?.[userId]||(read?n.created_at:null);
  const projection={id:n.id,type:n.type,title:n.title,message:n.message,eventId:n.event_id||null,projectId:n.project_id||null,workItemId:n.work_item_id||null,createdAt:n.created_at,readAt,deliveryStatus:"delivered",retryCount:0,templateVersion:1,is_read:!!read,priority:n.priority,category:n.category,created_at:n.created_at};
  if(external)return projection;
  return {...n,...projection,recipient:n.target_user_id||null,createdBy:n.created_by||null,read_by:Array.isArray(n.read_by)?n.read_by:[],work_item_id:n.work_item_id||null,project_id:n.project_id||null,target_user_id:n.target_user_id||null};
}

function notifyDemoWorkItem(item:any,targetUserId:string|null,title:string,message:string) {
  if(!targetUserId)return null;
  const notification={id:nextDemoId("NOTIF"),type:"task_update",title,message,target_user_id:targetUserId,project_id:item.project_id,work_item_id:item.id,read_by:[],read_at_by:{},priority:item.priority,category:"task_update",created_at:new Date().toISOString(),demo:true};
  getDemoState().notifications.unshift(notification);return notification;
}

function recordDemoWorkItemEvent(item:any,user:any,eventType:string,reason:any,payload:any={}) {
  const event={id:nextDemoId("WORK-EVENT"),work_item_id:item.id,project_id:item.project_id,event_type:eventType,actor_user_id:user?.id||null,reason:reason||null,payload,occurred_at:new Date().toISOString(),demo:true};
  getDemoState().workItemEvents.unshift(event);return event;
}

function demoProjectProjection(p:any) {
  const pm=listDemoUsers().find((u:any)=>u.id===p.pm_user_id);
  const buyer=getDemoState().buyers.find((b:any)=>b.id===p.buyer_id);
  return {...p,project_id:p.id,project_name:p.name,project_status:p.status,pm_name:pm?.name||null,pm_email:pm?.email||null,buyer_name:buyer?.name||null,basis_reference:p.basis_reference||null};
}
function demoBuyerProjectProjection(p:any) {
  const pm=listDemoUsers().find((u:any)=>u.id===p.pm_user_id);
  const buyer=getDemoState().buyers.find((b:any)=>b.id===p.buyer_id);
  return {id:p.id,project_id:p.id,name:p.name,project_name:p.name,status:p.status,project_status:p.status,target_quantity:p.target_quantity,settlement_unit:p.settlement_unit,export_country_code:p.export_country_code||null,buyer_name:buyer?.name||null,pm_name:pm?.name||null,pm_email:pm?.email||null,basis_type:p.basis_type||null,basis_reference:p.basis_reference||null,contract_reference:p.contract_reference||null,created_at:p.created_at,updated_at:p.updated_at};
}
function demoSupplierProjectProjection(p:any) {
  return {id:p.id,project_id:p.id,name:p.name,project_name:p.name,status:p.status,project_status:p.status,target_quantity:p.target_quantity,settlement_unit:p.settlement_unit,export_country_code:p.export_country_code||null,created_at:p.created_at,updated_at:p.updated_at};
}
function demoProjectProgressSummary(project:any,workItems:any[],reconciliations:any[]) {
  const targetQuantity=Number(project.target_quantity);
  const rows=(Array.isArray(reconciliations)?reconciliations:[])
    .filter((row:any)=>row.project_id===project.id&&row.simulation_only===true)
    .sort((a:any,b:any)=>Date.parse(b.reviewed_at||b.created_at||"")-Date.parse(a.reviewed_at||a.created_at||""));
  const latestByOperation=new Map<string,any>();
  for(const row of rows){
    const operation=String(row.loading_operation_id||row.id);
    if(!latestByOperation.has(operation))latestByOperation.set(operation,row);
  }
  const latest=[...latestByOperation.values()];
  const accepted=latest.filter((row:any)=>row.status==="accepted");
  const unitMismatch=accepted.some((row:any)=>String(row.unit||"").trim()!==String(project.settlement_unit||"").trim());
  const evidenceValid=latest.length>0&&accepted.length===latest.length&&!unitMismatch&&accepted.every((row:any)=>
    Number.isFinite(Number(row.accepted_quantity_mt))&&Number(row.accepted_quantity_mt)>0&&
    row.reviewer_is_independent===true&&!!row.evidence_ref
  );
  const status=latest.length===0?"no_accepted_evidence":unitMismatch?"unit_mismatch":evidenceValid?"verified":"pending_review";
  const actualQuantity=evidenceValid?accepted.reduce((sum:number,row:any)=>sum+Number(row.accepted_quantity_mt),0):null;
  const validTarget=Number.isFinite(targetQuantity)&&targetQuantity>0;
  const target={
    status:validTarget?status:"invalid_target",
    targetQuantity:validTarget?targetQuantity:null,
    unit:project.settlement_unit||null,
    actualQuantity:validTarget?actualQuantity:null,
    remainingQuantity:validTarget&&actualQuantity!==null?Math.max(0,targetQuantity-actualQuantity):null,
    progressPercent:validTarget&&actualQuantity!==null?actualQuantity/targetQuantity*100:null,
    acceptedEvidenceCount:evidenceValid?accepted.length:0,
  };
  const scoped=workItems.filter((item:any)=>item.project_id===project.id);
  return {
    target,
    blockers:{
      blocked:scoped.filter((item:any)=>item.status==="blocked").length,
      overdue:scoped.filter((item:any)=>item.is_overdue===true).length,
      unassigned:scoped.filter((item:any)=>!item.assignee_user_id&&["open","in_progress","blocked","submitted"].includes(item.status)).length,
      workItems:scoped.length,
    },
  };
}

function demoExternalDocumentProjection(d:any) {
  return {id:d.id,project_id:d.project_id,project_requirement_id:d.project_requirement_id,document_code:d.document_code,document_name:d.document_name,original_filename:d.original_filename,mime_type:d.mime_type,sha256_checksum:d.sha256_checksum,version_no:d.version_no,status:d.status,expiry_date:d.expiry_date,notes:d.notes,uploaded_at:d.uploaded_at,reviewed_at:d.reviewed_at,created_at:d.created_at,updated_at:d.updated_at};
}
function demoExternalRequirementProjection(d:any) {
  return {id:d.id,project_id:d.project_id,country_code:d.country_code,document_code:d.document_code,document_name:d.document_name,description:d.description,is_required:d.is_required,status:d.status,country_status:d.country_status,created_at:d.created_at,updated_at:d.updated_at};
}

export function registerDemoApiRoutes(app: Express) {
  registerDemoAuthRoutes(app);

  app.post("/api/v1/demo/reset", demoRequireAuth, demoRequireAdmin, (req: Request, res: Response) => {
    resetDemoState();
    ok(res, { ok: true, reset: true, demo: true });
  });

  app.get("/api/v1/health", (_req: Request, res: Response) => {
    ok(res, { status: "ok", demo: true, mode: "manual-trial", timestamp: new Date().toISOString(), database: "in-memory-demo", environment: process.env.NODE_ENV || "development" });
  });

  app.use("/api/v1", (req: Request, res: Response, next) => demoRequireAuth(req, res, next));

  // Stateful synthetic lifecycle routes override legacy NOT AVAILABLE placeholders.
  registerDemoWorkflowRoutes(app);
  registerDemoPartnerFinanceRoutes(app);

  app.get("/api/v1/pm/appointment/me", (req: Request, res: Response) => {
    const user=(req as any).user;
    const appointed=user?.role==="pm"&&isDemoPmAppointed(user.id);
    ok(res,{appointment:appointed?{status:"active",userId:user.id,role:"pm",demo:true}:null,canCreateProject:appointed,demo:true});
  });
  app.get("/api/v1/pm/portfolio", (req: Request, res: Response) => {
    const user=(req as any).user;
    if(user?.role!=="pm"||!isDemoPmAppointed(user.id)) return res.status(403).json({error:"Active PM appointment required",code:"DEMO_PM_APPOINTMENT_REQUIRED",demo:true});
    const projects=visibleDemoProjects((req as any).demo.session).map(demoProjectProjection);
    ok(res,{projects,portfolioCount:projects.length,demo:true});
  });
  app.get("/api/v1/pm/buyers", (req: Request, res: Response) => {
    const user=(req as any).user;
    if(user?.role!=="pm"||!isDemoPmAppointed(user.id)) return res.status(403).json({error:"Active PM appointment required",code:"DEMO_PM_APPOINTMENT_REQUIRED",demo:true});
    ok(res,{buyers:getDemoState().buyers.filter((b:any)=>b.is_active!==false),demo:true});
  });
  app.post("/api/v1/pm/projects", (req: Request, res: Response) => {
    const user=(req as any).user;
    if(user?.role!=="pm"||!isDemoPmAppointed(user.id)) return res.status(403).json({error:"Active PM appointment required",code:"DEMO_PM_APPOINTMENT_REQUIRED",demo:true});
    const body=req.body||{};
    const key=String(body.idempotencyKey||"").trim();
    if(!key||key.length>200) return res.status(400).json({error:"A valid idempotency key is required",code:"DEMO_IDEMPOTENCY_KEY_REQUIRED",demo:true});
    const s=getDemoState();
    const existingId=s.projectCreationIdempotency[`${user.id}:${key}`];
    if(existingId){
      const existing=projectById(existingId);
      if(existing){
        const replayMatches=existing.name===String(body.name||"").trim()
          &&Number(existing.target_quantity)===Number(body.targetQuantity)
          &&existing.buyer_id===String(body.buyerId||"")
          &&existing.basis_type===(body.basisType||"buyer_agreement")
          &&existing.basis_reference===String(body.basisReference||"").trim()
          &&existing.contract_reference===(String(body.contractReference||"").trim()||null)
          &&existing.settlement_unit===normalizeDemoSettlementUnit(body.settlementUnit||"MT")
          &&existing.export_country_code===(String(body.exportCountryCode||"").toUpperCase()||null)
          &&existing.description===(body.description||null)
          &&existing.basis_date===(body.basisDate||null)
          &&existing.evidence_url===(body.evidenceUrl||null)
          &&JSON.stringify(existing.commercial_terms||null)===JSON.stringify(body.commercialTerms||null);
        if(!replayMatches)return res.status(409).json({error:"Idempotency key was already used for a different Project creation payload",code:"DEMO_IDEMPOTENCY_CONFLICT",demo:true});
        return res.status(200).json({project:existing,idempotentReplay:true,demo:true});
      }
    }
    const name=typeof body.name==="string"?body.name.trim():"";
    const quantity=Number(body.targetQuantity);
    const buyerId=typeof body.buyerId==="string"?body.buyerId:"";
    const basisReference=typeof body.basisReference==="string"?body.basisReference.trim():"";
    const buyer=s.buyers.find((b:any)=>b.id===buyerId&&b.is_active!==false);
    const basisType=body.basisType===undefined?"buyer_agreement":typeof body.basisType==="string"?body.basisType:"INVALID";
    if(!["buyer_agreement","executed_contract"].includes(basisType)) return res.status(400).json({error:"Commercial basis type must be buyer_agreement or executed_contract",code:"DEMO_COMMERCIAL_BASIS_INVALID",demo:true});
    const settlementUnit=normalizeDemoSettlementUnit(body.settlementUnit||"MT");
    const exportCountryCode=body.exportCountryCode===undefined||body.exportCountryCode===null||body.exportCountryCode===""?null:typeof body.exportCountryCode==="string"?body.exportCountryCode.trim().toUpperCase():"INVALID";
    const basisDate=body.basisDate===undefined||body.basisDate===null||body.basisDate===""?null:typeof body.basisDate==="string"?body.basisDate.trim():"INVALID";
    const evidenceUrl=body.evidenceUrl===undefined||body.evidenceUrl===null||body.evidenceUrl===""?null:typeof body.evidenceUrl==="string"?body.evidenceUrl.trim():"INVALID";
    const description=body.description===undefined||body.description===null||body.description===""?null:typeof body.description==="string"?body.description.trim():"INVALID";
    const commercialTerms=body.commercialTerms;
    const commercialTermsProvided=commercialTerms!==undefined&&commercialTerms!==null;
    const commercialTermsInvalid=commercialTermsProvided&&(typeof commercialTerms!=="object"||Array.isArray(commercialTerms)||Object.keys(commercialTerms).some((key:any)=>key!=="summary")||(commercialTerms.summary!==undefined&&(typeof commercialTerms.summary!=="string"||commercialTerms.summary.length>4000)));
    const commercialSummary=commercialTerms?.summary;
    if(name.length<2||name.length>200||!Number.isFinite(quantity)||quantity<=0||!buyer||basisReference.length<2||basisReference.length>200||!settlementUnit||(exportCountryCode&&!/^[A-Z]{2}$/.test(exportCountryCode))||(basisDate&&!Number.isFinite(Date.parse(basisDate)))||(evidenceUrl&&!isValidDemoHttpsUrl(evidenceUrl))||(description&&description.length>2000)||commercialTermsInvalid||(commercialSummary!==undefined&&(typeof commercialSummary!=="string"||commercialSummary.length>4000))) return res.status(400).json({error:"Project requires valid name, quantity, Buyer, commercial basis, settlement unit, country/date/evidence and terms",code:"DEMO_PM_PROJECT_VALIDATION_FAILED",demo:true});
    const contractReference=body.contractReference===undefined||body.contractReference===null||body.contractReference===""?null:typeof body.contractReference==="string"?body.contractReference.trim():"INVALID";
    if(contractReference==="INVALID"||String(contractReference||"").length>60)return res.status(400).json({error:"Contract reference must be text up to 60 characters",code:"DEMO_PM_PROJECT_VALIDATION_FAILED",demo:true});
    let contract:any=null;
    if(body.basisType==="executed_contract"){
      if(contractReference.length<2) return res.status(400).json({error:"Executed contract reference is required",code:"DEMO_CONTRACT_REFERENCE_REQUIRED",demo:true});
      contract=s.contracts.find((x:any)=>x.buyer_id===buyerId&&x.code===contractReference&&x.is_active!==false)||null;
      if(!contract) return res.status(404).json({error:"No active executed contract matches the selected Buyer and reference. Create/verify the contract first; Manual Trial will not invent executed-contract records.",code:"DEMO_EXECUTED_CONTRACT_NOT_FOUND",demo:true});
    }
    const program={id:nextDemoId("PROGRAM"),name:`${name} Contract Program`,buyer_id:buyerId,contract_id:contract?.id||null,settlement_unit:settlementUnit,target_quantity:quantity,cadence:"monthly",generation_mode:"scheduled_draft",description:body.commercialTerms?.summary||body.description||null,is_active:true,created_at:new Date().toISOString(),updated_at:new Date().toISOString(),demo:true};
    s.contractPrograms.unshift(program);
    const project={id:nextDemoId("PROJECT"),contract_program_id:program.id,buyer_id:buyerId,contract_id:contract?.id||null,name,description,status:"draft",settlement_unit:settlementUnit,target_quantity:quantity,export_country_code:exportCountryCode,is_active:true,pm_user_id:user.id,created_by_user_id:user.id,assigned_user_ids:[user.id],basis_type:body.basisType||"buyer_agreement",basis_reference:basisReference,basis_date:basisDate,contract_reference:contractReference||null,evidence_url:evidenceUrl,commercial_terms:body.commercialTerms||null,started_at:null,created_at:new Date().toISOString(),updated_at:new Date().toISOString(),demo:true};
    s.projects.unshift(project);s.projectCreationIdempotency[`${user.id}:${key}`]=project.id;
    s.events.unshift({id:nextDemoId("EVENT"),event_type:"pm_project_created",project_id:project.id,contract_program_id:program.id,buyer_id:buyerId,contract_id:contract?.id||null,basis_type:project.basis_type,basis_reference:project.basis_reference,actor_user_id:user.id,server_timestamp:project.created_at,demo:true});
    touchDemoState();
    created(res,{project,contractProgram:program,demo:true});
  });
  app.get("/api/v1/admin/pm-appointments", (req: Request, res: Response) => {
    if((req as any).user?.role!=="platform_admin") return res.status(403).json({error:"Platform Admin role required",code:"DEMO_PLATFORM_ADMIN_REQUIRED",demo:true});
    const users=listDemoUsers();
    const appointments=getDemoState().pmAppointments.map((a:any)=>{const pm=users.find((u:any)=>u.id===a.user_id);return {...pm,...a,user_id:a.user_id,pm_user_id:a.user_id,pm_name:pm?.name||null,pm_email:pm?.email||null};});
    ok(res,{appointments,demo:true});
  });
  app.post("/api/v1/admin/pm-appointments", (req: Request, res: Response) => {
    if((req as any).user?.role!=="platform_admin") return res.status(403).json({error:"Platform Admin role required",code:"DEMO_PLATFORM_ADMIN_REQUIRED",demo:true});
    const body=req.body||{};const user=listDemoUsers().find((u:any)=>u.id===body.userId&&u.role==="pm");
    if(!user) return res.status(400).json({error:"Only synthetic PM personas may receive PM appointment",code:"DEMO_PM_USER_REQUIRED",demo:true});
    const reason=String(body.reason||"").trim();if(reason.length<5)return res.status(400).json({error:"Appointment reason must be at least 5 characters",code:"DEMO_REASON_REQUIRED",demo:true});
    const s=getDemoState();const existing=s.pmAppointments.find((a:any)=>a.user_id===user.id);
    if(existing?.status==="active") return res.status(409).json({error:"PM already has an active appointment",code:"DEMO_PM_ALREADY_APPOINTED",demo:true});
    if(existing){
      const previousStatus=existing.status;existing.status="active";existing.is_active=true;existing.reason=reason;existing.appointed_by_user_id=(req as any).user.id;existing.updated_at=new Date().toISOString();
      s.events.unshift({id:nextDemoId("EVENT"),event_type:"pm_appointment_reactivated",pm_appointment_id:existing.id,user_id:user.id,actor_user_id:(req as any).user.id,from_status:previousStatus,to_status:"active",reason,server_timestamp:new Date().toISOString(),demo:true});
      touchDemoState();return ok(res,{appointment:existing,previousStatus,status:"active",reason,demo:true});
    }
    const appointment={id:nextDemoId("PM-APPOINTMENT"),user_id:user.id,status:"active",is_active:true,appointed_by_user_id:(req as any).user.id,reason,appointed_at:new Date().toISOString(),updated_at:new Date().toISOString(),demo:true};
    s.pmAppointments.unshift(appointment);
    s.events.unshift({id:nextDemoId("EVENT"),event_type:"pm_appointment_created",pm_appointment_id:appointment.id,user_id:user.id,actor_user_id:(req as any).user.id,to_status:"active",reason,server_timestamp:new Date().toISOString(),demo:true});
    touchDemoState();created(res,{appointment,demo:true});
  });
  app.patch("/api/v1/admin/pm-appointments/:id", (req: Request, res: Response) => {
    if((req as any).user?.role!=="platform_admin") return res.status(403).json({error:"Platform Admin role required",code:"DEMO_PLATFORM_ADMIN_REQUIRED",demo:true});
    const appointmentId=Array.isArray(req.params.id)?req.params.id[0]:req.params.id;
    const a=getDemoState().pmAppointments.find((x:any)=>x.id===appointmentId);if(!a)return res.status(404).json({error:"PM appointment not found",demo:true});
    const status=String(req.body?.status||"");if(!["active","suspended","revoked"].includes(status))return res.status(400).json({error:"Invalid appointment status",code:"DEMO_INVALID_PM_STATUS",demo:true});
    const reason=String(req.body?.reason||"").trim();if(reason.length<5)return res.status(400).json({error:"Administrative reason must be at least 5 characters",code:"DEMO_REASON_REQUIRED",demo:true});
    const previousStatus=a.status;
    a.status=status;a.is_active=status==="active";a.reason=reason;a.updated_at=new Date().toISOString();
    getDemoState().events.unshift({id:nextDemoId("EVENT"),event_type:"pm_appointment_status_changed",pm_appointment_id:a.id,user_id:a.user_id,actor_user_id:(req as any).user.id,from_status:previousStatus,to_status:status,reason,server_timestamp:new Date().toISOString(),demo:true});
    touchDemoState();ok(res,{appointment:a,previousStatus,status,reason,demo:true});
  });
  app.get("/api/v1/admin/projects/:projectId/pm-governance", (req: Request, res: Response) => {
    if((req as any).user?.role!=="platform_admin") return res.status(403).json({error:"Platform Admin role required",code:"DEMO_PLATFORM_ADMIN_REQUIRED",demo:true});
    const projectId=String(Array.isArray(req.params.projectId)?req.params.projectId[0]:req.params.projectId||"");
    const p=projectById(projectId);if(!p) return res.status(404).json({error:"Project not found",code:"DEMO_PROJECT_NOT_FOUND",demo:true});
    const assigned=new Set([...(Array.isArray(p.assigned_user_ids)?p.assigned_user_ids:[]),...(p.pm_user_id?[p.pm_user_id]:[])]);
    const s=getDemoState() as any;s.projectRoleAssignments ||= [];
    const members=listDemoUsers().filter((u:any)=>assigned.has(u.id)).map((u:any)=>{
      const existing=s.projectRoleAssignments.find((x:any)=>x.project_id===p.id&&x.user_id===u.id);
      const roleCode=u.id===p.pm_user_id?"pm":u.role==="admin"?"project_admin":u.role==="warehouse"?"warehouse_manager":(u.role==="pm"||u.role==="pm_secondary")?null:u.role;
      let assignment=existing||null;
      if(!assignment&&roleCode){assignment={id:roleCode==="pm"?`DEMO-PM-ASSIGNMENT-${projectId}-${u.id}`:`DEMO-ROLE-ASSIGNMENT-${projectId}-${u.id}-${roleCode}`,project_id:p.id,user_id:u.id,project_role_id:`DEMO-ROLE-${roleCode.toUpperCase()}`,role_code:roleCode,role_name:CANONICAL_ROLE_TEMPLATES.find((x:any)=>x.code===roleCode)?.label||roleCode,is_active:true,expires_at:null,revoked_at:null,created_at:p.created_at||getDemoState().seededAt,demo:true};s.projectRoleAssignments.unshift(assignment);}
      return {id:`DEMO-MEMBER-${projectId}-${u.id}`,user_id:u.id,email:u.email,name:u.name,is_active:true,joined_at:p.created_at||getDemoState().seededAt,expires_at:null,deactivated_at:null,role_assignments:assignment?[{id:assignment.id,projectRoleId:assignment.project_role_id,roleCode:assignment.role_code,roleName:assignment.role_name,isActive:assignment.is_active,expiresAt:assignment.expires_at,revokedAt:assignment.revoked_at}]:[],demo:true};
    });
    const roles=CANONICAL_ROLE_TEMPLATES.filter((x:any)=>x.scope==="project"&&x.code!=="pm").map((x:any)=>({id:`DEMO-ROLE-${x.code.toUpperCase()}`,role_code:x.code,name:x.label,description:x.restrictions?.join(" ")||"",is_active:true,demo:true}));
    roles.unshift({id:"DEMO-ROLE-PM",role_code:"pm",name:"Project Manager",description:"PM is assigned through Admin appointment governance.",is_active:!!p.pm_user_id,demo:true});
    ok(res,{project:{id:p.id,name:p.name,is_active:p.is_active!==false,pm_user_id:p.pm_user_id||null},members,roles,demo:true});
  });

  app.post("/api/v1/admin/projects/:projectId/pm-appointment/:userId/deactivate", (req: Request, res: Response) => {
    if((req as any).user?.role!=="platform_admin") return res.status(403).json({error:"Platform Admin role required",code:"DEMO_PLATFORM_ADMIN_REQUIRED",demo:true});
    const projectId=String(Array.isArray(req.params.projectId)?req.params.projectId[0]:req.params.projectId||"");
    const userId=String(Array.isArray(req.params.userId)?req.params.userId[0]:req.params.userId||"");
    const reason=String(req.body?.reason||"").trim();
    if(reason.length<5) return res.status(400).json({error:"Administrative reason must be at least 5 characters",code:"DEMO_REASON_REQUIRED",demo:true});
    const p=projectById(projectId);if(!p) return res.status(404).json({error:"Project not found",code:"DEMO_PROJECT_NOT_FOUND",demo:true});
    if(p.pm_user_id!==userId) return res.status(404).json({error:"No active PM assignment found for this Project and user",code:"DEMO_ACTIVE_PM_ASSIGNMENT_NOT_FOUND",demo:true});
    p.pm_user_id=null;p.updated_at=new Date().toISOString();
    const s=getDemoState() as any;s.projectRoleAssignments ||= [];
    const pmAssignment=s.projectRoleAssignments.find((x:any)=>x.project_id===projectId&&x.user_id===userId&&x.role_code==="pm"&&x.is_active!==false);
    if(pmAssignment){pmAssignment.is_active=false;pmAssignment.revoked_at=new Date().toISOString();pmAssignment.revoked_by=(req as any).user.id;pmAssignment.revocation_reason=reason;}
    getDemoState().events.unshift({id:nextDemoId("EVENT"),event_type:"project_pm_assignment_deactivated",project_id:projectId,actor_user_id:(req as any).user.id,target_user_id:userId,reason,server_timestamp:new Date().toISOString(),demo:true});
    touchDemoState();ok(res,{ok:true,deactivatedAssignments:1,membershipPreserved:true,project:p,demo:true});
  });

  app.post("/api/v1/admin/projects/:id/pm-appointment", (req: Request, res: Response) => {
    if((req as any).user?.role!=="platform_admin") return res.status(403).json({error:"Platform Admin role required",code:"DEMO_PLATFORM_ADMIN_REQUIRED",demo:true});
    const projectId=Array.isArray(req.params.id)?req.params.id[0]:req.params.id;const p=projectById(projectId);if(!p)return res.status(404).json({error:"Project not found",demo:true});
    const target=listDemoUsers().find((u:any)=>u.id===req.body?.userId&&u.role==="pm");if(!target||!isDemoPmAppointed(target.id))return res.status(400).json({error:"Target must have active global PM appointment",code:"DEMO_PM_APPOINTMENT_REQUIRED",demo:true});
    const reason=String(req.body?.reason||"").trim();if(reason.length<5)return res.status(400).json({error:"Project PM assignment reason must be at least 5 characters",code:"DEMO_REASON_REQUIRED",demo:true});
    const previousPmUserId=p.pm_user_id||null;const s=getDemoState() as any;s.projectRoleAssignments ||= [];
    if(previousPmUserId&&previousPmUserId!==target.id){const prior=s.projectRoleAssignments.find((x:any)=>x.project_id===projectId&&x.user_id===previousPmUserId&&x.role_code==="pm"&&x.is_active!==false);if(prior){prior.is_active=false;prior.revoked_at=new Date().toISOString();prior.revoked_by=(req as any).user.id;prior.revocation_reason=reason;}}
    p.pm_user_id=target.id;p.created_by_user_id=p.created_by_user_id||target.id;p.assigned_user_ids=[...new Set([...(p.assigned_user_ids||[]),target.id])];p.updated_at=new Date().toISOString();
    let nextAssignment=s.projectRoleAssignments.find((x:any)=>x.project_id===projectId&&x.user_id===target.id&&x.role_code==="pm");
    if(!nextAssignment){nextAssignment={id:`DEMO-PM-ASSIGNMENT-${projectId}-${target.id}`,project_id:projectId,user_id:target.id,project_role_id:"DEMO-ROLE-PM",role_code:"pm",role_name:"Project Manager",is_active:true,expires_at:null,revoked_at:null,created_at:new Date().toISOString(),demo:true};s.projectRoleAssignments.unshift(nextAssignment);}else{nextAssignment.is_active=true;nextAssignment.revoked_at=null;nextAssignment.revoked_by=null;nextAssignment.revocation_reason=null;}
    getDemoState().events.unshift({id:nextDemoId("EVENT"),event_type:"project_pm_assigned",project_id:projectId,actor_user_id:(req as any).user.id,from_user_id:previousPmUserId,to_user_id:target.id,reason,server_timestamp:new Date().toISOString(),demo:true});
    touchDemoState();ok(res,{project:p,assignment:{fromUserId:previousPmUserId,toUserId:target.id,reason},demo:true});
  });
  app.post("/api/v1/admin/projects/:id/pm-transfer", (req: Request, res: Response) => {
    if((req as any).user?.role!=="platform_admin") return res.status(403).json({error:"Platform Admin role required",code:"DEMO_PLATFORM_ADMIN_REQUIRED",demo:true});
    const projectId=Array.isArray(req.params.id)?req.params.id[0]:req.params.id;const p=projectById(projectId);if(!p)return res.status(404).json({error:"Project not found",demo:true});
    const target=listDemoUsers().find((u:any)=>u.id===req.body?.userId&&u.role==="pm");if(!target||!isDemoPmAppointed(target.id))return res.status(400).json({error:"Target must have active global PM appointment",code:"DEMO_PM_APPOINTMENT_REQUIRED",demo:true});
    const reason=String(req.body?.reason||"").trim();
    if(reason.length<5)return res.status(400).json({error:"Transfer reason must be at least 5 characters",code:"DEMO_REASON_REQUIRED",demo:true});
    const previousPmUserId=p.pm_user_id||null;const s=getDemoState() as any;s.projectRoleAssignments ||= [];
    if(previousPmUserId&&previousPmUserId!==target.id){const prior=s.projectRoleAssignments.find((x:any)=>x.project_id===projectId&&x.user_id===previousPmUserId&&x.role_code==="pm"&&x.is_active!==false);if(prior){prior.is_active=false;prior.revoked_at=new Date().toISOString();prior.revoked_by=(req as any).user.id;prior.revocation_reason=reason;}}
    p.pm_user_id=target.id;p.assigned_user_ids=[...new Set([...(p.assigned_user_ids||[]),target.id])];p.updated_at=new Date().toISOString();
    let nextAssignment=s.projectRoleAssignments.find((x:any)=>x.project_id===projectId&&x.user_id===target.id&&x.role_code==="pm");
    if(!nextAssignment){nextAssignment={id:`DEMO-PM-ASSIGNMENT-${projectId}-${target.id}`,project_id:projectId,user_id:target.id,project_role_id:"DEMO-ROLE-PM",role_code:"pm",role_name:"Project Manager",is_active:true,expires_at:null,revoked_at:null,created_at:new Date().toISOString(),demo:true};s.projectRoleAssignments.unshift(nextAssignment);}else{nextAssignment.is_active=true;nextAssignment.revoked_at=null;nextAssignment.revoked_by=null;nextAssignment.revocation_reason=null;}
    getDemoState().events.unshift({id:nextDemoId("EVENT"),event_type:"project_pm_transferred",project_id:projectId,actor_user_id:(req as any).user.id,from_user_id:previousPmUserId,to_user_id:target.id,reason,server_timestamp:new Date().toISOString(),demo:true});
    touchDemoState();ok(res,{project:p,transfer:{fromUserId:previousPmUserId,toUserId:target.id,reason},demo:true});
  });

  app.get("/api/v1/projects/:id/my-permissions", (req: Request, res: Response) => {
    if(!demoRequireProjectPermission(req,res,"project.view")) return;
    const projectId=Array.isArray(req.params.id)?req.params.id[0]:req.params.id;
    const p=projectById(projectId);
    if(!p) return res.status(404).json({error:"Project not found",demo:true});
    const user=(req as any).user;
    ok(res,{projectId:p.id,permissions:demoPermissionsForRole(user?.role||"viewer"),role:user?.role||"viewer",demo:true});
  });
  app.get("/api/v1/buyer/documents", (req: Request, res: Response) => {
    const user=(req as any).user;
    if(user?.role!=="buyer") return res.status(403).json({error:"Buyer portal role required",code:"DEMO_ROLE_REQUIRED",demo:true});
    const buyerId=String(user.buyerId||"");
    if(!buyerId) return ok(res,{identityMapped:false,documents:[],scope:"unmapped-buyer",demo:true});
    const state=getDemoState();
    const visibleProjectIds=new Set(state.projects.filter((project:any)=>{
      const program=state.contractPrograms.find((x:any)=>x.id===project.contract_program_id);
      const contract=state.contracts.find((x:any)=>x.id===project.contract_id||x.id===program?.contract_id);
      return project.buyer_id===buyerId||program?.buyer_id===buyerId||contract?.buyer_id===buyerId;
    }).map((project:any)=>project.id));
    const documents=state.exportDocuments
      .filter((document:any)=>visibleProjectIds.has(document.project_id)&&document.status==="approved"&&!!document.sha256_checksum&&(!document.expiry_date||Date.parse(document.expiry_date)>=Date.now()))
      .map((document:any)=>({id:document.id,projectId:document.project_id,documentCode:document.document_code||null,filename:document.original_filename||"Shared export document",versionNo:document.version_no||1,reviewedAt:document.reviewed_at||null,expiryDate:document.expiry_date||null,status:"approved",canDownload:false,downloadAvailable:false,source:"synthetic-demo-metadata"}));
    ok(res,{identityMapped:true,accessGranted:true,buyerId,documents,scope:"buyer-entity-linked-approved-demo-documents",storage:"disabled-in-demo",demo:true});
  });

  app.get("/api/v1/buyer/shipments", (req: Request, res: Response) => {
    const user=(req as any).user;
    if(user?.role!=="buyer") return res.status(403).json({error:"Buyer portal role required",code:"DEMO_ROLE_REQUIRED",demo:true});
    const state=getDemoState();
    const buyerId=String((user as any).buyerId||"");
    // Entity mapping is server-derived from the selected synthetic persona.
    if(!buyerId) return ok(res,{identityMapped:false,shipments:[],scope:"unmapped-buyer",demo:true});
    const projects=state.projects.filter((p:any)=>{
      const program=state.contractPrograms.find((x:any)=>x.id===p.contract_program_id);
      const contract=state.contracts.find((x:any)=>x.id===p.contract_id||x.id===program?.contract_id);
      return p.buyer_id===buyerId||program?.buyer_id===buyerId||contract?.buyer_id===buyerId;
    });
    const shipments=projects.map((p:any)=>{
      const milestones=state.fieldCaptureSubmissions
        .filter((s:any)=>s.projectId===p.id&&s.reviewDecision==="accepted")
        .map((s:any)=>({id:s.id,label:s.milestoneLabel,eventType:s.captureKind,status:"verified",eventAt:s.capturedAt,serverReceivedAt:s.serverReceivedAt,source:"field_capture",sourceReference:s.id}))
        .sort((a:any,b:any)=>Date.parse(b.eventAt)-Date.parse(a.eventAt));
      return {id:p.id,projectName:p.name,status:p.status,targetQuantity:p.target_quantity,settlementUnit:p.settlement_unit,exportCountryCode:p.export_country_code||null,milestones,updatedAt:state.updatedAt};
    });
    ok(res,{identityMapped:true,accessGranted:true,buyerId,shipments,scope:"buyer-entity-linked-projects",dataFreshness:state.updatedAt,demo:true});
  });

  app.post("/api/v1/projects/:projectId/field-captures/sync", (req: Request, res: Response) => {
    const user=(req as any).user, projectId=String(req.params.projectId||""), body=req.body||{};
    if(!demoRequireProjectPermission(req,res,"project.view")) return;
    const state=getDemoState(), project=state.projects.find((p:any)=>p.id===projectId);
    if(!project) return res.status(404).json({error:"Project not found",demo:true});
    const workItem=state.workItems.find((w:any)=>w.id===String(body.workItemId||"")&&w.project_id===projectId&&w.assignee_user_id===user?.id&&!["resolved","closed","cancelled"].includes(String(w.status)));
    if(!workItem) return res.status(403).json({error:"Field Capture requires an active assignment to the authenticated field user.",code:"FIELD_CAPTURE_ASSIGNMENT_REQUIRED",demo:true});
    if(!["checkpoint","warehouse","inspection","exception"].includes(String(body.captureKind||""))||typeof body.note!=="string"||body.note.trim().length<1||!Number.isFinite(Date.parse(String(body.capturedAt||"")))) return res.status(400).json({error:"Invalid Field Capture payload.",code:"INVALID_FIELD_CAPTURE",demo:true});
    const captureId=String(body.captureId||"");
    if(!/^[0-9a-f-]{36}$/i.test(captureId)) return res.status(400).json({error:"Capture ID must be a UUID.",code:"INVALID_FIELD_CAPTURE_ID",demo:true});
    const existing=state.fieldCaptureSubmissions.find((s:any)=>s.projectId===projectId&&s.actorUserId===user.id&&s.captureId===captureId);
    if(existing) return ok(res,{submission:existing,replay:true,demo:true});
    const submission={id:nextDemoId("FIELD-CAPTURE"),projectId,workItemId:workItem.id,actorUserId:user.id,captureId,captureKind:String(body.captureKind),note:body.note.trim(),capturedAt:new Date(String(body.capturedAt)).toISOString(),serverReceivedAt:new Date().toISOString(),status:"submitted",reviewDecision:null,reviewerUserId:null,milestoneLabel:workItem.title,evidenceVerified:false};
    state.fieldCaptureSubmissions.unshift(submission);touchDemoState();
    created(res,{submission,replay:false,demo:true});
  });

  app.get("/api/v1/projects/:projectId/field-captures", (req: Request, res: Response) => {
    const projectId=String(req.params.projectId||"");
    if(!demoRequireProjectPermission(req,res,"project.view")) return;
    const state=getDemoState(),user=(req as any).user,perms=(req as any).demo.permissions||[];
    const canReview=user?.isAdmin===true||user?.role==="pm"||perms.includes("project.tasks.resolve");
    const canViewAll=canReview||perms.includes("project.tasks.view");
    const canViewOwn=user?.role==="field_manager";
    if(!canViewAll&&!canViewOwn) return res.status(403).json({error:"Field Capture read access requires an authorized reviewer or the submitting field user.",demo:true});
    const submissions=state.fieldCaptureSubmissions.filter((s:any)=>s.projectId===projectId&&(canViewAll||s.actorUserId===user?.id)).map((s:any)=>({...s,last_review_decision:s.reviewDecision,reviewer_user_id:s.reviewerUserId,server_received_at:s.serverReceivedAt,capture_kind:s.captureKind,work_item_id:s.workItemId,captured_at:s.capturedAt,note:s.note,status:s.status}));
    ok(res,{submissions,canReview,demo:true});
  });

  app.post("/api/v1/projects/:projectId/field-captures/:submissionId/review", (req: Request, res: Response) => {
    const projectId=String(req.params.projectId||""),submissionId=String(req.params.submissionId||""),user=(req as any).user,perms=(req as any).demo.permissions||[],body=req.body||{};
    if(!demoRequireProjectPermission(req,res,"project.view")) return;
    if(!(user?.role==="pm"||user?.isAdmin===true||perms.includes("project.tasks.resolve"))) return res.status(403).json({error:"Field Capture review permission required.",demo:true});
    const submission=getDemoState().fieldCaptureSubmissions.find((s:any)=>s.id===submissionId&&s.projectId===projectId);
    if(!submission) return res.status(404).json({error:"Field Capture submission not found.",demo:true});
    if(submission.actorUserId===user.id) return res.status(403).json({error:"Maker-checker: reviewer must differ from submitter.",code:"FIELD_CAPTURE_MAKER_CHECKER",demo:true});
    if(submission.reviewDecision) return res.status(409).json({error:"Field Capture review is final.",code:"FIELD_CAPTURE_FINAL_DECISION",demo:true});
    const decision=String(body.decision||""),reason=String(body.reason||"");
    if(!["accepted","rejected","needs_review"].includes(decision)||decision!=="accepted"&&reason.trim().length<5) return res.status(400).json({error:"Invalid review decision or missing reason.",demo:true});
    submission.reviewDecision=decision;submission.reviewerUserId=user.id;submission.reviewedAt=new Date().toISOString();submission.status=decision==="accepted"?"accepted":decision==="rejected"?"rejected":"needs_review";
    touchDemoState();ok(res,{submission,decision,reviewed:true,demo:true});
  });
  app.get("/api/v1/supplier/shipments", (req: Request, res: Response) => {
    const user=(req as any).user;
    if(user?.role!=="supplier") return res.status(403).json({error:"Supplier portal role required",code:"DEMO_ROLE_REQUIRED",demo:true});
    const state=getDemoState();
    const supplierId=String((user as any).supplierId||"");
    // Supplier association is not modeled in the current synthetic dataset. Fail closed until
    // an explicit Project-Supplier link exists rather than leaking every assigned Project.
    const projects=supplierId?state.projects.filter((p:any)=>(Array.isArray(p.supplier_ids)&&p.supplier_ids.includes(supplierId))||(p.supplier_id===supplierId)): [];
    ok(res,{identityMapped:!!supplierId,supplierId:supplierId||null,shipments:projects.map((p:any)=>({id:p.id,projectName:p.name,status:p.status,targetQuantity:p.target_quantity,settlementUnit:p.settlement_unit,exportCountryCode:p.export_country_code||null})),scope:supplierId?"mapped-supplier":"unmapped-supplier",demo:true});
  });

  app.get("/api/v1/me", (req: Request, res: Response) => {
    const user = (req as any).user;
    const s = getDemoState();
    const personaRoleCode=user.personaKey==="admin"?"project_admin":user.role;
    const personaTemplate=CANONICAL_ROLE_TEMPLATES.find((r:any)=>r.code===personaRoleCode);
    const permissions = demoPermissionsForRole(user.role);
    const memberships = user.role==="platform_admin"?[]:visibleDemoProjects((req as any).demo.session).map((p: any) => ({ projectId: p.id, projectName: p.name, roleId: null, catalogRoleId: null, catalogRoleName: personaTemplate?.label||user.role, projectRoleId: null, roleCode: personaRoleCode, roleName: personaTemplate?.label||user.role, isActive: true, joinedAt: s.seededAt, roleAssignments:[{roleCode:personaRoleCode,roleName:personaTemplate?.label||user.role,isActive:true,roleIsActive:true,revokedAt:null,expiresAt:null,permissions}] }));
    ok(res, {
      status: "authenticated",
      user: { ...user, accountStatus: "active", platformAdmin: user.role==="platform_admin", simulationTrainer:user.isAdmin===true, projectMemberships: memberships, permissions, portalAccess: ["admin","workspace","field","buyer","partner","reports"] }
    });
  });

  // Projects
  app.get("/api/v1/projects", (req, res) => { const user=(req as any).user;const projects=visibleDemoProjects((req as any).demo.session);ok(res,{projects:projects.map((p:any)=>user?.role==="buyer"?demoBuyerProjectProjection(p):user?.role==="supplier"?demoSupplierProjectProjection(p):demoProjectProjection(p))}); });
  app.get("/api/v1/projects/:id", (req, res) => {
    if (!demoRequireProjectPermission(req,res,"project.view")) return;
    const projectId=Array.isArray(req.params.id)?req.params.id[0]:req.params.id;
    const p = projectById(projectId);
    if (!p) return res.status(404).json({ error: "Project not found", demo: true });
    const user=(req as any).user;
    const project=user?.role==="buyer"?demoBuyerProjectProjection(p):user?.role==="supplier"?demoSupplierProjectProjection(p):p;
    ok(res, { project, demo:true });
  });
  app.get("/api/v1/projects/:id/detail", (req, res) => {
    if (!demoRequireProjectPermission(req,res,"project.view")) return;
    const projectId=Array.isArray(req.params.id)?req.params.id[0]:req.params.id;
    const p = projectById(projectId);
    if (!p) return res.status(404).json({ error: "Project not found", demo: true });
    const assigned=new Set([...(Array.isArray(p.assigned_user_ids)?p.assigned_user_ids:[]),...(p.pm_user_id?[p.pm_user_id]:[])]);
    const demoUsers=listDemoUsers().filter((u:any)=>assigned.has(u.id));
    const roles=Array.from(new Set(demoUsers.map((u:any)=>u.role==="warehouse"?"warehouse_manager":u.role==="pm_secondary"?"pm":u.role==="admin"?"project_admin":u.role)))
      .map((code:string)=>CANONICAL_ROLE_TEMPLATES.find((r:any)=>r.code===code)).filter(Boolean)
      .map((r:any)=>({id:`DEMO-ROLE-${r.code}`,role_code:r.code,name:r.label,is_active:true,description:r.restrictions.join(" "),demo:true}));
    const members=demoUsers.map((u:any)=>({id:`DEMO-MEMBER-${p.id}-${u.id}`,user_id:u.id,email:u.email,name:u.name,is_active:true,joined_at:p.created_at||getDemoState().seededAt,expires_at:null,deactivated_at:null,role_assignments:[{id:`DEMO-ROLE-ASSIGNMENT-${p.id}-${u.id}`,projectRoleId:`DEMO-ROLE-${u.role==="warehouse"?"warehouse_manager":u.role==="pm_secondary"?"pm":u.role==="admin"?"project_admin":u.role}`,roleCode:u.role==="warehouse"?"warehouse_manager":u.role==="pm_secondary"?"pm":u.role==="admin"?"project_admin":u.role,roleName:u.name,isActive:true,roleIsActive:true,expiresAt:null,revokedAt:null}],demo:true}));
    const user=(req as any).user;
    const externalBuyer=user?.role==="buyer";
    ok(res, { project: externalBuyer?demoBuyerProjectProjection(p):user?.role==="supplier"?demoSupplierProjectProjection(p):p, operatingProfile: null, members:externalBuyer||user?.role==="supplier"?[]:members, roles:externalBuyer||user?.role==="supplier"?[]:roles, moduleReadiness: { demo: true }, demoCapabilities: { operatingProfile: false, projectMembers: false, projectRoles: false, note: externalBuyer?"Buyer portal detail excludes internal membership and role data.":"Read-only synthetic Project membership/role projection. Mutations are not simulated." } });
  });
  app.post("/api/v1/projects", (req, res) => {
    const creator=(req as any).user;
    if(creator?.role!=="pm"||!isDemoPmAppointed(creator.id)) return res.status(403).json({error:"Project creation requires an active PM appointment in Manual Trial Mode",code:"DEMO_PM_APPOINTMENT_REQUIRED",demo:true});
    if (!demoRequireProjectPermission(req, res, "project.configuration.manage") && !(req as any).user?.isAdmin) return;
    const s = getDemoState();
    const body = req.body || {};
    const allowedFields=new Set(["contractProgramId","name","description","targetQuantity","settlementUnit","exportCountryCode"]);
    const forbiddenFields=Object.keys(body).filter((key:any)=>!allowedFields.has(key));
    if(forbiddenFields.length)return res.status(400).json({error:"Unsupported generic Project fields; commercial Buyer/Contract basis and lifecycle state must use governed PM workflows.",code:"DEMO_PROJECT_CREATE_FIELDS_INVALID",fields:forbiddenFields,demo:true});
    const name=typeof body.name==="string"?body.name.trim():"";
    const description=body.description===undefined||body.description===null?null:body.description;
    const quantity=Number(body.targetQuantity);
    const settlementUnit=normalizeDemoSettlementUnit(body.settlementUnit||"MT");
    const exportCountryCode=body.exportCountryCode===undefined||body.exportCountryCode===null||body.exportCountryCode===""?null:typeof body.exportCountryCode==="string"?body.exportCountryCode.trim().toUpperCase():"INVALID";
    const contractProgramId=body.contractProgramId===undefined||body.contractProgramId===null||body.contractProgramId===""?null:typeof body.contractProgramId==="string"?body.contractProgramId.trim():"INVALID";
    if(name.length<2||name.length>200||!Number.isFinite(quantity)||quantity<=0||!settlementUnit||!["MT","KG","Ton","T"].includes(settlementUnit)||(description!==null&&(typeof description!=="string"||description.length>2000))||(exportCountryCode&&!/^[A-Z]{2}$/.test(exportCountryCode))||(contractProgramId==="INVALID"))return res.status(400).json({error:"Generic Project skeleton requires valid name, positive quantity, settlement unit, description and country.",code:"DEMO_PROJECT_CREATE_INVALID",demo:true});
    if(contractProgramId&&!visibleDemoContractPrograms((req as any).demo.session).some((x:any)=>x.id===contractProgramId))return res.status(404).json({error:"Contract Program not found",code:"DEMO_CONTRACT_PROGRAM_NOT_FOUND",demo:true});
    const p = { id: nextDemoId("PROJECT"), contract_program_id: contractProgramId, name, description, status:"draft", settlement_unit:settlementUnit, target_quantity:quantity, export_country_code:exportCountryCode, commercial_basis_status:"pending", is_active: true, pm_user_id: creator?.role==="pm"?creator.id:null, created_by_user_id: creator?.id||null, assigned_user_ids: creator?.role==="pm"?[creator.id]:[], started_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    s.projects.unshift(p);
    s.events.unshift({id:nextDemoId("EVENT"),event_type:"demo_project_skeleton_created",project_id:p.id,actor_user_id:creator?.id||null,target_quantity:p.target_quantity,commercial_basis_status:"pending",server_timestamp:p.created_at,demo:true});
    touchDemoState();
    created(res, { project: p, roles: [], demo: true });
  });
  app.patch("/api/v1/projects/:id", (req, res) => { if (!demoRequireProjectPermission(req, res, "project.configuration.manage")) return;
    const s = getDemoState();
    const p = s.projects.find((x: any) => x.id === req.params.id);
    if (!p) return res.status(404).json({ error: "Project not found", demo: true });
    const body=req.body||{};
    const allowed=new Set(["name","description","targetQuantity","target_quantity","settlementUnit","settlement_unit","exportCountryCode","export_country_code"]);
    const forbidden=Object.keys(body).filter((key)=>!allowed.has(key));
    if(forbidden.length)return res.status(400).json({error:"Project ownership, Buyer/Contract linkage, assignments, and lifecycle status must use governed workflows; unsupported fields rejected.",code:"DEMO_PROJECT_PATCH_FIELDS_INVALID",fields:forbidden,demo:true});
    const name=body.name===undefined?undefined:String(body.name).trim();
    const quantity=body.targetQuantity??body.target_quantity;
    if(name!==undefined&&(name.length<2||name.length>200))return res.status(400).json({error:"Project name must be 2-200 characters",code:"DEMO_PROJECT_PATCH_INVALID",demo:true});
    if(body.description!==undefined&&body.description!==null&&(typeof body.description!=="string"||body.description.length>2000))return res.status(400).json({error:"Description must be text up to 2000 characters",code:"DEMO_PROJECT_PATCH_INVALID",demo:true});
    if(quantity!==undefined&&(!Number.isFinite(Number(quantity))||Number(quantity)<=0))return res.status(400).json({error:"Target quantity must be positive",code:"DEMO_PROJECT_PATCH_INVALID",demo:true});
    const settlementUnit=body.settlementUnit??body.settlement_unit;
    const normalizedSettlementUnit=settlementUnit===undefined?undefined:normalizeDemoSettlementUnit(settlementUnit);
    if(settlementUnit!==undefined&&(!normalizedSettlementUnit||!["MT","KG","Ton","T"].includes(normalizedSettlementUnit)))return res.status(400).json({error:"Unsupported settlement unit",code:"DEMO_PROJECT_PATCH_INVALID",demo:true});
    const country=body.exportCountryCode??body.export_country_code;
    if(country!==undefined&&country!==null&&String(country).trim()&&!/^[A-Za-z]{2}$/.test(String(country).trim()))return res.status(400).json({error:"Export country code must be ISO alpha-2",code:"DEMO_PROJECT_PATCH_INVALID",demo:true});
    const before={name:p.name,description:p.description,target_quantity:p.target_quantity,settlement_unit:p.settlement_unit,export_country_code:p.export_country_code};
    if(name!==undefined)p.name=name;
    if(body.description!==undefined)p.description=body.description===null?null:String(body.description);
    if(quantity!==undefined)p.target_quantity=Number(quantity);
    if(settlementUnit!==undefined)p.settlement_unit=normalizedSettlementUnit;
    if(country!==undefined)p.export_country_code=String(country||"").toUpperCase()||null;
    const after={name:p.name,description:p.description,target_quantity:p.target_quantity,settlement_unit:p.settlement_unit,export_country_code:p.export_country_code};
    const changedFields=Object.keys(after).filter((key:any)=>JSON.stringify((before as any)[key])!==JSON.stringify((after as any)[key]));
    if(!changedFields.length)return ok(res,{project:p,noChanges:true,demo:true});
    p.updated_at=new Date().toISOString();
    getDemoState().events.unshift({id:nextDemoId("EVENT"),event_type:"project_updated",project_id:p.id,actor_user_id:(req as any).user?.id||null,changed_fields:changedFields,before,after,server_timestamp:p.updated_at,demo:true});
    touchDemoState();
    ok(res, { project: p, demo: true });
  });
  app.post("/api/v1/projects/:id/archive", (req, res) => { if (!demoRequireProjectPermission(req, res, "project.configuration.manage")) return;
    const p = projectById(req.params.id); if (!p) return res.status(404).json({ error: "Project not found", demo: true });
    const previousStatus=p.status;p.status = "archived"; p.updated_at = new Date().toISOString();
    getDemoState().events.unshift({id:nextDemoId("EVENT"),event_type:"project_status_changed",project_id:p.id,actor_user_id:(req as any).user?.id||null,from_status:previousStatus,to_status:p.status,action:"archive",server_timestamp:p.updated_at,demo:true});
    touchDemoState(); ok(res, { project: p, demo: true });
  });
  app.post("/api/v1/projects/:id/activate", (req, res) => { if (!demoRequireProjectPermission(req, res, "project.configuration.manage")) return; const p = projectById(req.params.id); if (!p) return res.status(404).json({ error: "Project not found", demo: true }); const previousStatus=p.status;p.status = "active"; p.updated_at = new Date().toISOString(); getDemoState().events.unshift({id:nextDemoId("EVENT"),event_type:"project_status_changed",project_id:p.id,actor_user_id:(req as any).user?.id||null,from_status:previousStatus,to_status:p.status,action:"activate",server_timestamp:p.updated_at,demo:true});touchDemoState(); ok(res, { project: p, demo: true }); });
  app.post("/api/v1/projects/:id/deactivate", (req, res) => { if (!demoRequireProjectPermission(req, res, "project.configuration.manage")) return; const p = projectById(req.params.id); if (!p) return res.status(404).json({ error: "Project not found", demo: true }); const previousStatus=p.status;p.status = "inactive"; p.updated_at = new Date().toISOString(); getDemoState().events.unshift({id:nextDemoId("EVENT"),event_type:"project_status_changed",project_id:p.id,actor_user_id:(req as any).user?.id||null,from_status:previousStatus,to_status:p.status,action:"deactivate",server_timestamp:p.updated_at,demo:true});touchDemoState(); ok(res, { project: p, demo: true }); });
  app.get("/api/v1/projects/:projectId/work-items", (req, res) => {
    const projectId=String(req.params.projectId||"");
    if(!demoRequireProjectPermission(req,res,"project.view")) return;
    const p=projectById(projectId);if(!p)return res.status(404).json({error:"Project not found",demo:true});
    const user=(req as any).user;const perms=(req as any).demo.permissions||[];
    const canViewAll=user?.isAdmin===true||user?.role==="pm"||perms.includes("project.tasks.view")||perms.includes("project.tasks.resolve")||perms.includes("project.tasks.assign");
    const roleCode=user?.role==="warehouse"?"warehouse_manager":user?.role==="pm_secondary"?"pm":user?.role;
    const status=typeof req.query.status==="string"?req.query.status:null;
    const items=getDemoState().workItems.filter((item:any)=>item.project_id===projectId&&(canViewAll||(item.owner_role_code===roleCode&&(!item.assignee_user_id||item.assignee_user_id===user.id)))&&(!status||item.status===status));
    ok(res,{workItems:items.map((item:any)=>({...item,is_overdue:!!item.due_at&&new Date(item.due_at).getTime()<Date.now()&&!["resolved","closed","cancelled"].includes(item.status)})),scope:canViewAll?"project":"assigned",dataFreshness:new Date().toISOString(),demo:true});
  });
  app.get("/api/v1/projects/:projectId/work-items/:id/events", (req, res) => {
    const projectId=String(req.params.projectId||"");const workItemId=String(req.params.id||"");
    if(!demoRequireProjectPermission(req,res,"project.view")) return;
    const p=projectById(projectId);if(!p)return res.status(404).json({error:"Project not found",demo:true});
    const item=getDemoState().workItems.find((w:any)=>w.id===workItemId&&w.project_id===projectId);if(!item)return res.status(404).json({error:"Work item not found",demo:true});
    const user=(req as any).user;const roleCode=user?.role==="warehouse"?"warehouse_manager":user?.role==="pm_secondary"?"pm":user?.role;const perms=(req as any).demo.permissions||[];
    const canViewAll=user?.isAdmin===true||user?.role==="pm"||perms.includes("project.tasks.view")||perms.includes("project.tasks.resolve")||perms.includes("project.tasks.assign");
    if(!canViewAll&&(item.owner_role_code!==roleCode||(item.assignee_user_id&&item.assignee_user_id!==user.id)))return res.status(404).json({error:"Work item not found",demo:true});
    ok(res,{events:getDemoState().workItemEvents.filter((e:any)=>e.work_item_id===workItemId&&e.project_id===projectId).sort((a:any,b:any)=>Number(String(a.id).split("-").pop())-Number(String(b.id).split("-").pop())),demo:true});
  });
  app.post("/api/v1/projects/:projectId/work-items", (req, res) => {
    const projectId=String(req.params.projectId||"");const user=(req as any).user;const body=req.body||{};
    if(!demoRequireProjectPermission(req,res,"project.tasks.create")) return;
    const p=projectById(projectId);if(!p)return res.status(404).json({error:"Project not found",demo:true});
    const title=String(body.title||"").trim();const ownerRoleCode=String(body.ownerRoleCode||"");
    if(title.length<3||title.length>240||!CANONICAL_ROLE_TEMPLATES.some((r:any)=>r.scope==="project"&&r.code===ownerRoleCode))return res.status(400).json({error:"A 3-240 character title and valid Project role are required.",code:"DEMO_WORK_ITEM_VALIDATION_FAILED",demo:true});
    if(body.priority&&!["low","normal","high","critical"].includes(body.priority))return res.status(400).json({error:"Invalid priority",demo:true});
    if(body.workItemType&&!["task","instruction","exception","approval_request","follow_up"].includes(body.workItemType))return res.status(400).json({error:"Invalid workItemType",demo:true});
    if(body.dueAt&&!Number.isFinite(Date.parse(body.dueAt)))return res.status(400).json({error:"Invalid dueAt",demo:true});
    const assignedUsers=listDemoUsers().filter((u:any)=>p.assigned_user_ids?.includes(u.id)&&((u.role==="warehouse"?"warehouse_manager":u.role==="pm_secondary"?"pm":u.role==="admin"?"project_admin":u.role)===ownerRoleCode));
    if(!assignedUsers.length)return res.status(422).json({error:"Owner role is not active in this Project.",code:"DEMO_PROJECT_ROLE_NOT_ACTIVE",demo:true});
    const assignee=body.assigneeUserId?assignedUsers.find((u:any)=>u.id===body.assigneeUserId):null;if(body.assigneeUserId&&!assignee)return res.status(422).json({error:"Assignee must hold the selected active Project role.",code:"DEMO_ASSIGNEE_ROLE_MISMATCH",demo:true});
    const item={id:nextDemoId("WORK"),project_id:projectId,work_item_type:body.workItemType||"task",title,description:body.description||null,priority:body.priority||"normal",owner_role_code:ownerRoleCode,assignee_user_id:assignee?.id||null,status:"open",due_at:body.dueAt||null,escalation_level:0,created_by:user.id,created_at:new Date().toISOString(),updated_at:new Date().toISOString(),demo:true};
    getDemoState().workItems.unshift(item);recordDemoWorkItemEvent(item,user,"created",body.reason||"Task created",{ownerRoleCode,assigneeUserId:item.assignee_user_id});notifyDemoWorkItem(item,item.assignee_user_id||assignedUsers[0]?.id,"Penugasan: "+item.title,"Tugas baru ditugaskan ke role "+ownerRoleCode+".");touchDemoState();created(res,{workItem:item,demo:true});
  });
  app.patch("/api/v1/projects/:projectId/work-items/:id", (req, res) => {
    const projectId=String(req.params.projectId||"");const workItemId=String(req.params.id||"");const user=(req as any).user;const perms=(req as any).demo.permissions||[];const body=req.body||{};const action=String(body.action||"");
    if(!demoRequireProjectPermission(req,res,"project.view")) return;
    const p=projectById(projectId);if(!p)return res.status(404).json({error:"Project not found",demo:true});
    const item=getDemoState().workItems.find((w:any)=>w.id===workItemId&&w.project_id===projectId);if(!item)return res.status(404).json({error:"Work item not found",demo:true});
    if(!["assign","acknowledge","start","block","submit","resolve","close","reopen","escalate","comment","cancel"].includes(action))return res.status(400).json({error:"Unsupported work item action",demo:true});
    const roleCode=user?.role==="warehouse"?"warehouse_manager":user?.role==="pm_secondary"?"pm":user?.role;const assigned=(item.owner_role_code===roleCode&&(!item.assignee_user_id||item.assignee_user_id===user.id));
    const canResolve=perms.includes("project.tasks.resolve");const canAssign=perms.includes("project.tasks.assign");const canEscalate=perms.includes("project.tasks.escalate");
    if(action==="assign"&&!canAssign)return res.status(403).json({error:"Task assignment requires project.tasks.assign",demo:true});
    if(["resolve","close","reopen","cancel"].includes(action)&&!canResolve)return res.status(403).json({error:"Task resolution requires project.tasks.resolve",demo:true});
    if(action==="escalate"&&!assigned&&!canEscalate)return res.status(403).json({error:"Only assigned owner or PM may escalate",demo:true});
    if(["acknowledge","start","block","submit"].includes(action)&&!assigned)return res.status(403).json({error:"Only assigned owner may change operational task status",demo:true});
    if(action==="comment"&&!assigned&&!perms.includes("project.tasks.update"))return res.status(403).json({error:"Only assigned owner or PM may comment",demo:true});
    if(["closed","cancelled"].includes(item.status)&&action!=="reopen")return res.status(409).json({error:"Terminal task must be reopened before further action",demo:true});
    if(item.status==="resolved"&&!["close","reopen"].includes(action))return res.status(409).json({error:"Resolved task may only be closed or reopened",demo:true});
    const before={status:item.status,owner_role_code:item.owner_role_code,assignee_user_id:item.assignee_user_id};
    if(action==="assign"){
      const targetRole=String(body.ownerRoleCode||"");const reason=String(body.reason||"").trim();if(!targetRole||reason.length<5)return res.status(400).json({error:"ownerRoleCode and reassignment reason are required",demo:true});
      const targetUsers=listDemoUsers().filter((u:any)=>p.assigned_user_ids?.includes(u.id)&&((u.role==="warehouse"?"warehouse_manager":u.role==="pm_secondary"?"pm":u.role==="admin"?"project_admin":u.role)===targetRole));
      const target=body.assigneeUserId?targetUsers.find((u:any)=>u.id===body.assigneeUserId):null;if(!targetUsers.length||(body.assigneeUserId&&!target))return res.status(422).json({error:"Assignee must hold active Project role",demo:true});
      item.owner_role_code=targetRole;item.assignee_user_id=target?.id||null;item.status="open";if(body.dueAt!==undefined)item.due_at=body.dueAt||null;if(body.priority!==undefined){if(!["low","normal","high","critical"].includes(body.priority))return res.status(400).json({error:"Invalid priority",demo:true});item.priority=body.priority;}
    } else if(action==="acknowledge"){if(item.status!=="open")return res.status(409).json({error:"Only open tasks can be acknowledged",demo:true});item.status="acknowledged";item.acknowledged_at=new Date().toISOString();
    } else if(action==="start"){if(!["acknowledged","blocked"].includes(item.status))return res.status(409).json({error:"Task must be acknowledged or blocked",demo:true});item.status="in_progress";item.started_at=item.started_at||new Date().toISOString();
    } else if(action==="block"){if(!["acknowledged","in_progress"].includes(item.status)||String(body.reason||"").trim().length<5)return res.status(400).json({error:"Block reason required",demo:true});item.status="blocked";item.block_reason=String(body.reason).trim();
    } else if(action==="submit"){if(!["in_progress","blocked","acknowledged"].includes(item.status))return res.status(409).json({error:"Task must be acknowledged or in progress",demo:true});item.status="submitted";item.submitted_at=new Date().toISOString();
    } else if(action==="resolve"){if(item.status!=="submitted")return res.status(409).json({error:"Only submitted tasks can be resolved",demo:true});item.status="resolved";item.resolved_at=new Date().toISOString();item.resolved_by=user.id;
    } else if(action==="close"){if(item.status!=="resolved")return res.status(409).json({error:"Only resolved tasks can be closed",demo:true});item.status="closed";item.closed_at=new Date().toISOString();item.closed_by=user.id;
    } else if(action==="reopen"){if(!["resolved","closed"].includes(item.status)||String(body.reason||"").trim().length<5)return res.status(400).json({error:"Reopen reason required",demo:true});item.status="open";item.resolved_at=null;item.closed_at=null;
    } else if(action==="cancel"){if(String(body.reason||"").trim().length<5)return res.status(400).json({error:"Cancellation reason required",demo:true});item.status="cancelled";
    } else if(action==="escalate"){if(["resolved","closed","cancelled"].includes(item.status)||String(body.reason||"").trim().length<5)return res.status(400).json({error:"Escalation reason required",demo:true});item.escalation_level=(item.escalation_level||0)+1;
    } else if(action==="comment"){if(String(body.comment||"").trim().length<2)return res.status(400).json({error:"Comment required",demo:true});}
    item.updated_at=new Date().toISOString();recordDemoWorkItemEvent(item,user,action,body.reason||body.comment||null,{action,before,after:{status:item.status,owner_role_code:item.owner_role_code,assignee_user_id:item.assignee_user_id},comment:body.comment||null});
    if(action==="assign")notifyDemoWorkItem(item,item.assignee_user_id||projectById(projectId)?.pm_user_id||null,"Penugasan: "+item.title,"Tugas dialihkan ke role "+item.owner_role_code+".");
    else if(["submit","block","escalate"].includes(action))notifyDemoWorkItem(item,projectById(projectId)?.pm_user_id||null,action==="submit"?"Tugas menunggu review PM: "+item.title:action==="block"?"Tugas terblokir: "+item.title:"Eskalasi tugas: "+item.title,"Status tugas: "+item.status+(body.reason?"; alasan: "+body.reason:""));
    else if(["resolve","close"].includes(action))notifyDemoWorkItem(item,item.assignee_user_id,"Pembaruan tugas: "+item.title,"Status tugas diperbarui menjadi "+item.status+".");
    touchDemoState();ok(res,{workItem:item,demo:true});
  });

  app.get("/api/v1/projects/:id/module-readiness", (req, res) => { if(!demoRequireProjectPermission(req,res,"project.view")) return; ok(res, { readiness: { demo: true, status: "simulated" } }); });

  // Commercial
  app.get("/api/v1/contract-programs", (req, res) => {
    if(!demoRequireAnyPermission(req,res,["contract.view","manage_contract_programs"])) return;
    const session=(req as any).demo.session;const projectId=String(req.query.projectId||"");
    ok(res,{contractPrograms:visibleDemoContractPrograms(session,projectId||undefined),demo:true});
  });
  app.get("/api/v1/contract-programs/:id", (req, res) => {
    if(!demoRequireAnyPermission(req,res,["contract.view","manage_contract_programs"])) return;
    const session=(req as any).demo.session;const projectId=String(req.query.projectId||"");
    const x=visibleDemoContractPrograms(session,projectId||undefined).find((i:any)=>i.id===req.params.id);
    if(!x)return res.status(404).json({error:"Contract Program not found",demo:true});
    ok(res,{contractProgram:x,demo:true});
  });
  app.post("/api/v1/contract-programs", (req,res)=>{
    if(!demoRequireProjectPermission(req,res,"manage_contract_programs"))return;
    const s=getDemoState();const b=req.body||{};const projectId=typeof b.projectId==="string"?b.projectId:typeof b.project_id==="string"?b.project_id:"";const project=projectById(projectId);
    if(!project||!canDemoUserAccessProject((req as any).demo.session,project))return res.status(404).json({error:"Project not found",code:"DEMO_PROJECT_NOT_FOUND",demo:true});
    const allowed=new Set(["projectId","project_id","name","targetQuantity","buyerId","contractId","settlementUnit","cadence","generationMode","description"]);
    const forbidden=Object.keys(b).filter((key:any)=>!allowed.has(key));
    if(forbidden.length)return res.status(400).json({error:"Unsupported Contract Program fields",code:"DEMO_CONTRACT_PROGRAM_INVALID",fields:forbidden,demo:true});
    const name=typeof b.name==="string"?b.name.trim():"";const quantity=Number(b.targetQuantity);
    if(name.length<2||name.length>200||!Number.isFinite(quantity)||quantity<=0)return res.status(400).json({error:"Name and positive target quantity required",code:"DEMO_CONTRACT_PROGRAM_INVALID",demo:true});
    const buyerId=b.buyerId===undefined||b.buyerId===null||b.buyerId===""?String(project.buyer_id||"").trim()||null:typeof b.buyerId==="string"?b.buyerId.trim():"INVALID";
    const contractId=b.contractId===undefined||b.contractId===null||b.contractId===""?String(project.contract_id||"").trim()||null:typeof b.contractId==="string"?b.contractId.trim():"INVALID";
    const buyer=buyerId&&buyerId!=="INVALID"?s.buyers.find((x:any)=>x.id===buyerId&&x.is_active!==false):null;
    const contract=contractId&&contractId!=="INVALID"?s.contracts.find((x:any)=>x.id===contractId&&x.is_active!==false):null;
    if(buyerId==="INVALID"||(buyerId&&!buyer))return res.status(404).json({error:"Active Buyer not found",code:"DEMO_BUYER_NOT_FOUND",demo:true});
    if(contractId==="INVALID"||(contractId&&(!contract||contract.buyer_id!==buyerId)))return res.status(404).json({error:"Active Contract not found or does not belong to the selected Buyer",code:"DEMO_CONTRACT_NOT_FOUND_OR_MISMATCHED",demo:true});
    const settlementUnit=normalizeDemoSettlementUnit(b.settlementUnit||project.settlement_unit||"MT");
    if(!settlementUnit||!["MT","KG","Ton","T"].includes(settlementUnit))return res.status(400).json({error:"Unsupported settlement unit",code:"DEMO_CONTRACT_PROGRAM_INVALID",demo:true});
    const cadence=b.cadence===undefined?"monthly":typeof b.cadence==="string"?b.cadence.trim():"INVALID";
    const generationMode=b.generationMode===undefined?"scheduled_draft":typeof b.generationMode==="string"?b.generationMode.trim():"INVALID";
    const description=b.description===undefined||b.description===null?null:typeof b.description==="string"?b.description:"INVALID";
    if(cadence.length<2||cadence.length>40||generationMode.length<2||generationMode.length>40||description==="INVALID"||(description&&description.length>2000))return res.status(400).json({error:"Cadence, generation mode and description must be valid text values",code:"DEMO_CONTRACT_PROGRAM_INVALID",demo:true});
    const createdAt=new Date().toISOString();
    const x={id:nextDemoId("PROGRAM"),project_id:project.id,name,buyer_id:buyerId,contract_id:contractId,settlement_unit:settlementUnit,target_quantity:quantity,cadence,generation_mode:generationMode,description,is_active:true,created_at:createdAt,updated_at:createdAt,demo:true};
    s.contractPrograms.unshift(x);
    s.events.unshift({id:nextDemoId("EVENT"),event_type:"contract_program_created",contract_program_id:x.id,project_id:x.project_id,buyer_id:x.buyer_id,contract_id:x.contract_id,actor_user_id:(req as any).user?.id||null,server_timestamp:createdAt,demo:true});
    touchDemoState();created(res,{contractProgram:x,demo:true});
  });
  app.patch("/api/v1/contract-programs/:id",(req,res)=>{
    if(!demoRequireProjectPermission(req,res,"manage_contract_programs"))return;
    const s=getDemoState();const b=req.body||{};const projectId=typeof b.projectId==="string"?b.projectId:typeof b.project_id==="string"?b.project_id:typeof req.query.projectId==="string"?req.query.projectId:"";const project=projectById(projectId);
    if(!project||!canDemoUserAccessProject((req as any).demo.session,project))return res.status(404).json({error:"Project not found",code:"DEMO_PROJECT_NOT_FOUND",demo:true});
    const x=visibleDemoContractPrograms((req as any).demo.session,projectId).find((i:any)=>i.id===req.params.id);
    if(!x)return res.status(404).json({error:"Contract program not found",demo:true});
    const allowed=new Set(["projectId","project_id","name","settlementUnit","targetQuantity","cadence","generationMode","description","isActive"]);
    const forbidden=Object.keys(b).filter((key:any)=>!allowed.has(key));
    if(forbidden.length)return res.status(400).json({error:"Buyer/Contract linkage and Project ownership cannot be changed through Contract Program PATCH.",code:"DEMO_CONTRACT_PROGRAM_PATCH_FIELDS_INVALID",fields:forbidden,demo:true});
    const updates:any={};
    if(b.name!==undefined){if(typeof b.name!=="string")return res.status(400).json({error:"Program name must be text",code:"DEMO_CONTRACT_PROGRAM_INVALID",demo:true});const name=b.name.trim();if(name.length<2||name.length>200)return res.status(400).json({error:"Program name must be 2-200 characters",code:"DEMO_CONTRACT_PROGRAM_INVALID",demo:true});updates.name=name;}
    if(b.settlementUnit!==undefined){const unit=normalizeDemoSettlementUnit(b.settlementUnit);if(!unit||!["MT","KG","Ton","T"].includes(unit))return res.status(400).json({error:"Unsupported settlement unit",code:"DEMO_CONTRACT_PROGRAM_INVALID",demo:true});updates.settlement_unit=unit;}
    if(b.targetQuantity!==undefined){const quantity=Number(b.targetQuantity);if(!Number.isFinite(quantity)||quantity<=0)return res.status(400).json({error:"Target quantity must be positive",code:"DEMO_CONTRACT_PROGRAM_INVALID",demo:true});updates.target_quantity=quantity;}
    if(b.cadence!==undefined){if(typeof b.cadence!=="string")return res.status(400).json({error:"Cadence must be text",code:"DEMO_CONTRACT_PROGRAM_INVALID",demo:true});const cadence=b.cadence.trim();if(cadence.length<2||cadence.length>40)return res.status(400).json({error:"Invalid cadence",code:"DEMO_CONTRACT_PROGRAM_INVALID",demo:true});updates.cadence=cadence;}
    if(b.generationMode!==undefined){if(typeof b.generationMode!=="string")return res.status(400).json({error:"Generation mode must be text",code:"DEMO_CONTRACT_PROGRAM_INVALID",demo:true});const mode=b.generationMode.trim();if(mode.length<2||mode.length>40)return res.status(400).json({error:"Invalid generation mode",code:"DEMO_CONTRACT_PROGRAM_INVALID",demo:true});updates.generation_mode=mode;}
    if(b.description!==undefined){if(b.description!==null&&(typeof b.description!=="string"||b.description.length>2000))return res.status(400).json({error:"Description must be text up to 2000 characters",code:"DEMO_CONTRACT_PROGRAM_INVALID",demo:true});updates.description=b.description===null?null:b.description;}
    if(b.isActive!==undefined){if(typeof b.isActive!=="boolean")return res.status(400).json({error:"isActive must be boolean",code:"DEMO_CONTRACT_PROGRAM_INVALID",demo:true});updates.is_active=b.isActive;}
    const before={name:x.name,settlement_unit:x.settlement_unit,target_quantity:x.target_quantity,cadence:x.cadence,generation_mode:x.generation_mode,description:x.description,is_active:x.is_active};
    const after={...before,...updates};
    const changedFields=Object.keys(updates).filter((key:any)=>JSON.stringify((before as any)[key])!==JSON.stringify((after as any)[key]));
    if(!changedFields.length)return ok(res,{contractProgram:x,noChanges:true,demo:true});
    Object.assign(x,updates);x.updated_at=new Date().toISOString();
    s.events.unshift({id:nextDemoId("EVENT"),event_type:"contract_program_updated",contract_program_id:x.id,project_id:x.project_id,actor_user_id:(req as any).user?.id||null,changed_fields:changedFields,before,after,server_timestamp:x.updated_at,demo:true});
    touchDemoState();ok(res,{contractProgram:x,demo:true});
  });
  app.get("/api/v1/cycle-policies", (req,res) => {
    if(!demoRequireAnyPermission(req,res,["manage_contract_programs"])) return;
    const session=(req as any).demo.session;const programs=visibleDemoContractPrograms(session,String(req.query.projectId||"")||undefined);
    const ids=new Set(programs.map((p:any)=>p.id));
    ok(res,{cyclePolicies:getDemoState().cyclePolicies.filter((x:any)=>ids.has(x.contract_program_id)),demo:true});
  });
  app.post("/api/v1/cycle-policies", (req,res) => {
    if(!demoRequireProjectPermission(req,res,"manage_contract_programs")) return;
    const s=getDemoState();const b=req.body||{};const projectId=String(b.projectId||b.project_id||"");const project=projectById(projectId);
    if(!project||!canDemoUserAccessProject((req as any).demo.session,project))return res.status(404).json({error:"Project not found",code:"DEMO_PROJECT_NOT_FOUND",demo:true});
    const program=visibleDemoContractPrograms((req as any).demo.session,projectId).find((p:any)=>p.id===b.contractProgramId);
    if(!program)return res.status(404).json({error:"Contract Program not found",code:"DEMO_CONTRACT_PROGRAM_NOT_FOUND",demo:true});
    const cadence=String(b.cadence||program.cadence||"").trim();
    const quantity=Number(b.targetQuantity??program.target_quantity);
    const generationMode=String(b.generationMode||program.generation_mode||"").trim();
    if(cadence.length<2||cadence.length>40||generationMode.length<2||generationMode.length>40||!Number.isFinite(quantity)||quantity<=0)return res.status(400).json({error:"Cycle policy requires valid cadence, generation mode, and positive target quantity",code:"DEMO_CYCLE_POLICY_INVALID",demo:true});
    const x={id:nextDemoId("CYCLE"),project_id:project.id,contract_program_id:program.id,cadence,target_quantity:quantity,generation_mode:generationMode,is_active:true,created_at:new Date().toISOString(),updated_at:new Date().toISOString(),demo:true};
    s.cyclePolicies.unshift(x);touchDemoState();created(res,{cyclePolicy:x,demo:true});
  });
  app.get("/api/v1/buyers", (req,res)=>{ if(!demoRequireAnyPermission(req,res,["buyer.manage","buyer.requirement.view","finance.view"])) return; const user=(req as any).user; const projectId=String(req.query.projectId||""); const project=projectId?projectById(projectId):null; const buyers=user?.role==="buyer"?getDemoState().buyers.filter((b:any)=>b.id===user?.buyerId):user?.role==="finance"?(project?getDemoState().buyers.filter((b:any)=>b.id===project.buyer_id):[]):getDemoState().buyers; ok(res,{buyers,demo:true}); });
  app.post("/api/v1/buyers", (req,res)=>{
    if(!demoRequireProjectPermission(req,res,"buyer.manage"))return;
    const s=getDemoState();const b=req.body||{};
    const name=typeof b.name==="string"?b.name.trim():"";
    const code=b.code===undefined||b.code===null||b.code===""?null:typeof b.code==="string"?b.code.trim():"INVALID";
    const country=b.countryCode===undefined||b.countryCode===null||b.countryCode===""?null:typeof b.countryCode==="string"?b.countryCode.trim().toUpperCase():"INVALID";
    if(name.length<2||name.length>200||(code&&(code==="INVALID"||code.length<2||code.length>40))||(country&&country!=="INVALID"&&!/^[A-Z]{2}$/.test(country))||country==="INVALID")return res.status(400).json({error:"Buyer requires valid name, optional unique code and ISO alpha-2 country",code:"DEMO_BUYER_INVALID",demo:true});
    if(code&&s.buyers.some((x:any)=>String(x.code||"").toUpperCase()===code.toUpperCase()))return res.status(409).json({error:"Buyer code already exists",code:"DEMO_BUYER_CODE_CONFLICT",demo:true});
    const createdAt=new Date().toISOString();const x={id:nextDemoId("BUYER"),name,code,country_code:country,is_active:true,created_at:createdAt,updated_at:createdAt};
    s.buyers.unshift(x);
    s.events.unshift({id:nextDemoId("EVENT"),event_type:"buyer_created",buyer_id:x.id,actor_user_id:(req as any).user?.id||null,name:x.name,code:x.code,country_code:x.country_code,server_timestamp:createdAt,demo:true});
    touchDemoState();created(res,{buyer:x,demo:true});
  });
  app.patch("/api/v1/buyers/:id", (req,res)=>{
    if(!demoRequireProjectPermission(req,res,"buyer.manage"))return;
    const s=getDemoState();const x=s.buyers.find((i:any)=>i.id===req.params.id);if(!x)return res.status(404).json({error:"Buyer not found",demo:true});
    const b=req.body||{};const allowed=new Set(["name","code","countryCode","isActive"]);const forbidden=Object.keys(b).filter((key:any)=>!allowed.has(key));
    if(forbidden.length)return res.status(400).json({error:"Unsupported Buyer fields",code:"DEMO_BUYER_PATCH_FIELDS_INVALID",fields:forbidden,demo:true});
    const name=b.name===undefined?x.name:typeof b.name==="string"?b.name.trim():"INVALID";
    const code=b.code===undefined?x.code:b.code===null||b.code===""?null:typeof b.code==="string"?b.code.trim():"INVALID";
    const country=b.countryCode===undefined?x.country_code:b.countryCode===null||b.countryCode===""?null:typeof b.countryCode==="string"?b.countryCode.trim().toUpperCase():"INVALID";
    if(name==="INVALID"||name.length<2||name.length>200||(code&&(code==="INVALID"||code.length<2||code.length>40))||(country&&(country==="INVALID"||!/^[A-Z]{2}$/.test(country))))return res.status(400).json({error:"Invalid Buyer fields",code:"DEMO_BUYER_INVALID",demo:true});
    if(code&&s.buyers.some((i:any)=>i.id!==x.id&&String(i.code||"").toUpperCase()===code.toUpperCase()))return res.status(409).json({error:"Buyer code already exists",code:"DEMO_BUYER_CODE_CONFLICT",demo:true});
    if(b.isActive!==undefined&&typeof b.isActive!=="boolean")return res.status(400).json({error:"isActive must be boolean",code:"DEMO_BUYER_INVALID",demo:true});
    const before={name:x.name,code:x.code,country_code:x.country_code,is_active:x.is_active};
    x.name=name;x.code=code;x.country_code=country;if(b.isActive!==undefined)x.is_active=b.isActive;
    const after={name:x.name,code:x.code,country_code:x.country_code,is_active:x.is_active};
    const changedFields=Object.keys(after).filter((key:any)=>JSON.stringify((before as any)[key])!==JSON.stringify((after as any)[key]));
    if(!changedFields.length)return ok(res,{buyer:x,noChanges:true,demo:true});
    x.updated_at=new Date().toISOString();
    s.events.unshift({id:nextDemoId("EVENT"),event_type:"buyer_updated",buyer_id:x.id,actor_user_id:(req as any).user?.id||null,changed_fields:changedFields,before,after,server_timestamp:x.updated_at,demo:true});
    touchDemoState();ok(res,{buyer:x,demo:true});
  });
  app.get("/api/v1/buyers/:id", (req,res)=>{ if(!demoRequireAnyPermission(req,res,["buyer.manage","buyer.requirement.view"])) return; const user=(req as any).user; if(user?.role==="buyer"&&req.params.id!==user?.buyerId) return res.status(404).json({error:"Buyer not found",demo:true}); const x=getDemoState().buyers.find((i:any)=>i.id===req.params.id); if(!x) return res.status(404).json({error:"Buyer not found", demo:true}); ok(res,{buyer:x,demo:true}); });
  app.get("/api/v1/contracts", (req,res)=>{
    if(!demoRequireAnyPermission(req,res,["contract.view","contract.manage","buyer.requirement.view"])) return;
    const user=(req as any).user;const projectId=String(req.query.projectId||"");
    const contracts=user?.isAdmin===true?getDemoState().contracts:visibleDemoContracts((req as any).demo.session,projectId||undefined);
    ok(res,{contracts,demo:true});
  });
  app.post("/api/v1/contracts", (req,res)=>{ if (!demoRequireProjectPermission(req,res,"contract.manage")) return; const s=getDemoState(); const b=req.body||{};const projectId=String(b.projectId||b.project_id||"");const project=projectById(projectId);if(!project||!canDemoUserAccessProject((req as any).demo.session,project))return res.status(404).json({error:"Project not found",code:"DEMO_PROJECT_NOT_FOUND",demo:true});const buyerId=String(b.buyerId||project.buyer_id||"");const buyer=s.buyers.find((x:any)=>x.id===buyerId&&x.is_active!==false);const program=s.contractPrograms.find((x:any)=>x.id===project.contract_program_id);const projectBuyer=project.buyer_id||program?.buyer_id||null;if(!buyer)return res.status(404).json({error:"Active Buyer not found",code:"DEMO_BUYER_NOT_FOUND",demo:true});if(projectBuyer&&projectBuyer!==buyerId)return res.status(409).json({error:"Contract Buyer must match the Project's commercial Buyer",code:"DEMO_CONTRACT_BUYER_MISMATCH",demo:true});const code=String(b.code||"").trim();const name=String(b.name||"").trim();const startDate=String(b.startDate||"").trim();const endDate=String(b.endDate||"").trim()||null;if(code.length<2||code.length>60||name.length<2||name.length>200||!Number.isFinite(Date.parse(startDate))||(endDate&&(!Number.isFinite(Date.parse(endDate))||Date.parse(endDate)<Date.parse(startDate))))return res.status(400).json({error:"Contract requires valid code, name, start date, and optional end date not before start",code:"DEMO_CONTRACT_INVALID",demo:true});if(s.contracts.some((x:any)=>x.buyer_id===buyerId&&String(x.code||"").toUpperCase()===code.toUpperCase()))return res.status(409).json({error:"Contract code already exists for Buyer",code:"DEMO_CONTRACT_CODE_CONFLICT",demo:true});const x={id:nextDemoId("CONTRACT"),buyer_id:buyerId,code,name,start_date:startDate,end_date:endDate,is_active:true,project_id:project.id,created_at:new Date().toISOString(),updated_at:new Date().toISOString()};s.contracts.unshift(x);touchDemoState();created(res,{contract:x,demo:true}); });
  app.get("/api/v1/contracts/:id", (req,res)=>{
    if(!demoRequireAnyPermission(req,res,["contract.view","contract.manage","buyer.requirement.view"])) return;
    const user=(req as any).user;const projectId=String(req.query.projectId||"");
    const contracts=user?.isAdmin===true?getDemoState().contracts:visibleDemoContracts((req as any).demo.session,projectId||undefined);
    const x=contracts.find((i:any)=>i.id===req.params.id);
    if(!x)return res.status(404).json({error:"Contract not found",demo:true});
    ok(res,{contract:x,demo:true});
  });
  app.get("/api/v1/buyer-projects", (req,res)=>{ if(!demoRequireAnyPermission(req,res,["buyer.requirement.view","buyer.shipment.view"])) return; const user=(req as any).user;const state=getDemoState();const buyerId=String(user?.buyerId||"");const projects=buyerId?state.projects.filter((p:any)=>{const program=state.contractPrograms.find((x:any)=>x.id===p.contract_program_id);const contract=state.contracts.find((x:any)=>x.id===p.contract_id||x.id===program?.contract_id);return p.buyer_id===buyerId||program?.buyer_id===buyerId||contract?.buyer_id===buyerId;}):[]; ok(res,{identityMapped:!!buyerId,buyerProjects:projects.map((p:any)=>({id:p.id,name:p.name,status:p.status,settlement_unit:p.settlement_unit,target_quantity:p.target_quantity,created_at:p.created_at}))}); });
  app.get("/api/v1/supplier-projects", (req,res)=>{ if(!demoRequireAnyPermission(req,res,["supplier.view"])) return; const user=(req as any).user;const supplierId=String(user?.supplierId||"");const projects=supplierId?getDemoState().projects.filter((p:any)=>(Array.isArray(p.supplier_ids)&&p.supplier_ids.includes(supplierId))||(p.supplier_id===supplierId)):[]; ok(res,{identityMapped:!!supplierId,supplierProjects:projects.map((p:any)=>({id:p.id,name:p.name,status:p.status,settlement_unit:p.settlement_unit,target_quantity:p.target_quantity,created_at:p.created_at}))}); });

  // Reports / dashboard
  app.get("/api/v1/reports/portfolio", (req,res)=>{ if(!demoRequireAnyPermission(req,res,["reports.view","report.view","reports.create"])) return; const projects=visibleDemoProjects((req as any).demo.session); ok(res,{activeProjects:projects.filter((p:any)=>p.status==="active").length, contractVolume:projects.reduce((a:number,p:any)=>a+Number(p.target_quantity||0),0), approvedBudget:null, shipmentCount:0, committedCost:null, actualCost:null, outstandingReceivables:null, criticalComplianceBlockers:null, dataFreshness:new Date().toISOString(), demo:true}); });
  app.get("/api/v1/reports/project/:projectId", (req,res)=>{ if(!demoRequireProjectPermission(req,res,"project.view")||!demoRequireAnyPermission(req,res,["reports.view","report.view"])) return; const projectId=Array.isArray(req.params.projectId)?req.params.projectId[0]:req.params.projectId; const p=projectById(projectId); if(!p) return res.status(404).json({error:"Project not found",demo:true}); const user=(req as any).user;const reportProject=user?.role==="buyer"?demoBuyerProjectProjection(p):user?.role==="supplier"?demoSupplierProjectProjection(p):p;ok(res,{project:reportProject, demo:true, activeProjects:1, contractVolume:Number(p.target_quantity||0), approvedBudget:null, shipmentCount:0, dataFreshness:new Date().toISOString()}); });
  app.get("/api/v1/reports/templates", (req,res)=>{ if(!demoRequireAnyPermission(req,res,["reports.view","report.view"])) return; ok(res,{templates:[{id:"DEMO-TPL-001",name:"Demo Portfolio Summary",type:"portfolio"}], demo:true}); });
  app.get("/api/v1/reports/runs", (req,res)=>{
    if(!demoRequireAnyPermission(req,res,["reports.view","report.view"])) return;
    const user=(req as any).user;const allowed=new Set(visibleDemoProjects((req as any).demo.session).map((p:any)=>p.id));
    const runs=getDemoState().reportRuns.filter((r:any)=>r.project_id?allowed.has(r.project_id):(user?.isAdmin===true||r.created_by_user_id===user?.id));
    const external=user?.role==="buyer"||user?.role==="supplier";
    ok(res,{runs:external?runs.map((r:any)=>({id:r.id,project_id:r.project_id,template:r.template,status:r.status,note:r.note,created_at:r.created_at})):runs,demo:true});
  });
  app.post("/api/v1/reports/generate", (req,res)=>{
    if(!demoRequireProjectPermission(req,res,"reports.generate")) return;
    const projectId=String(req.body?.projectId||"");const project=projectId?projectById(projectId):null;
    if(!project&&((req as any).user?.isAdmin!==true))return res.status(400).json({error:"Project context is required for report generation",code:"DEMO_REPORT_PROJECT_REQUIRED",demo:true});
    if(project&&!canDemoUserAccessProject((req as any).demo.session,project))return res.status(404).json({error:"Project not found",code:"DEMO_PROJECT_NOT_FOUND",demo:true});
    const s=getDemoState();const id=nextDemoId("REPORT");const createdAt=new Date().toISOString();
    const reportPayload={project:{id:project?.id||null,name:project?.name||"Portfolio"},generatedAt:createdAt,synthetic:true,source:"manual_trial_in_memory",paymentExecution:false,summary:{targetQuantity:project?.target_quantity??null,settlementUnit:project?.settlement_unit??null},notice:"Synthetic JSON report for Manual Trial only; not a real financial or regulatory filing."};
    const run={id,project_id:project?.id||null,created_by_user_id:(req as any).user?.id||null,template:req.body?.template||req.body?.templateId||"demo",templateId:req.body?.templateId||req.body?.template||"demo",templateVersion:"demo-v1",status:"completed",fileReference:`demo-json://report-runs/${id}`,artifactFormat:"application/json",reportPayload,note:"Synthetic in-memory JSON artifact; no binary file or external storage operation is represented as completed.",created_at:createdAt,generated_at:createdAt};
    s.reportRuns.unshift(run);touchDemoState();created(res,{run,demo:true});
  });
  app.get("/api/v1/reports/kpis/operational", (req,res)=>{ if(!demoRequireAnyPermission(req,res,["operations.view","logistics.view","inventory.view","warehouse.view","shipping.view"])) return; ok(res,{kpis:{demo:true}, message:"Simulated demo KPI data", demo:true}); });
  app.get("/api/v1/reports/kpis/financial", (req,res)=>{ if(!demoRequireAnyPermission(req,res,["finance.view","accounting.view"])) return; ok(res,{kpis:{demo:true}, message:"Simulated demo KPI data", demo:true}); });
  app.get("/api/v1/reports/historical", (req,res)=>{ if(!demoRequireAnyPermission(req,res,["reports.view","report.view"])) return; ok(res,{historical:[], demo:true}); });

  // Notifications / workflows
  app.get("/api/v1/notifications", (req,res)=>{ const user=(req as any).user; const visible=new Set(visibleDemoProjects((req as any).demo.session).map((p:any)=>p.id)); const rows=getDemoState().notifications.filter((n:any)=>!n.target_user_id||n.target_user_id===user.id).filter((n:any)=>!n.project_id||visible.has(n.project_id)); const notifications=rows.map((n:any)=>demoNotificationProjection(n,user.id,user?.role==="buyer"||user?.role==="supplier")); ok(res,{notifications,unreadCount:notifications.filter((n:any)=>!n.readAt).length,demo:true}); });
  app.post("/api/v1/notifications", (req,res)=>{ if (!demoRequireProjectPermission(req,res,"notifications.manage")) return; const s=getDemoState(); const n={id:nextDemoId("NOTIF"), type:req.body?.type||"info", title:req.body?.title||"Demo notification", message:req.body?.message||"", target_user_id:req.body?.targetUserId||req.body?.recipient||null, project_id:req.body?.projectId||null, read_by:[],read_at_by:{},priority:req.body?.priority||"normal",category:req.body?.category||"info",created_by:(req as any).user?.id,created_at:new Date().toISOString(),demo:true}; if(n.project_id&&!s.projects.some((p:any)=>p.id===n.project_id)) return res.status(404).json({error:"Project not found",demo:true}); s.notifications.unshift(n); touchDemoState(); created(res,{notification:n,demo:true}); });
  app.patch("/api/v1/notifications/:id/read", (req,res)=>{ const s=getDemoState(); const n=s.notifications.find((x:any)=>x.id===req.params.id); const user=(req as any).user; const visible=new Set(visibleDemoProjects((req as any).demo.session).map((p:any)=>p.id)); if(!n|| (n.target_user_id&&n.target_user_id!==user?.id) || (n.project_id&&!visible.has(n.project_id)) ) return res.status(404).json({error:"Notification not found",demo:true}); n.read_by=Array.isArray(n.read_by)?n.read_by:[]; n.read_at_by=n.read_at_by&&typeof n.read_at_by==="object"?n.read_at_by:{}; if(user?.id&&!n.read_by.includes(user.id)) n.read_by.push(user.id); if(user?.id)n.read_at_by[user.id]=new Date().toISOString(); touchDemoState(); ok(res,{notification:demoNotificationProjection(n,user.id),demo:true}); });
  app.get("/api/v1/workflows/project/:projectId", (req,res)=>{ if(!demoRequireProjectPermission(req,res,"project.view")||!demoRequireAnyPermission(req,res,["workflow.view"])) return; ok(res,{workflows:getDemoState().workflowDefinitions, demo:true}); });
  app.get("/api/v1/admin/portfolio-summary", (req: Request, res: Response) => {
    const user=(req as any).user;
    if(user?.role!=="platform_admin") return res.status(403).json({error:"Platform Admin role required",code:"DEMO_PLATFORM_ADMIN_REQUIRED",demo:true});
    const s=getDemoState() as any;
    const projects=s.projects.map((p:any)=>({...p}));
    const workItems=s.workItems.map((item:any)=>{
      const due=Date.parse(item.due_at||"");
      const terminal=["completed","closed","cancelled"].includes(String(item.status||"").toLowerCase());
      return {...item,is_overdue:!terminal&&Number.isFinite(due)&&due<Date.now()};
    });
    const projectProgress=projects.map((p:any)=>({
      projectId:p.id,
      projectName:p.name,
      ...demoProjectProgressSummary(p,workItems,s.quantityReconciliations),
      scheduleBaseline:{status:"unconfigured"},
    }));
    const units=[...new Set(projects.map((p:any)=>String(p.settlement_unit||"").trim()).filter(Boolean))];
    const portfolio={
      activeProjects:projects.filter((p:any)=>p.status==="active").length,
      contractVolume:projects.length>0&&units.length===1&&projects.every((p:any)=>Number.isFinite(Number(p.target_quantity)))?projects.reduce((sum:number,p:any)=>sum+Number(p.target_quantity),0):null,
      contractVolumeUnit:units.length===1?units[0]:null,
    };
    return ok(res,{portfolio,projects,projectProgress,workItems,dataFreshness:s.updatedAt||s.seededAt||null,demo:true,simulationOnly:true});
  });

  app.get("/api/v1/admin/p17-control-tower", (req: Request, res: Response) => {
    const user=(req as any).user;
    if(user?.role!=="platform_admin") return res.status(403).json({error:"Platform Admin role required",code:"DEMO_PLATFORM_ADMIN_REQUIRED",demo:true});
    const s=getDemoState() as any;
    const projects=s.projects.map((p:any)=>({
      id:p.id,name:p.name,status:p.status,
      shipments:{shipment_count:null,planned_quantity:null},
      loading:{loading_operations:null},
      voyages:{voyage_count:null},
      nominations:{pending_nominations:null},
      portCalls:{actual_port_calls:null},
      documents:{approved_documents:null},
      workItems:{
        overdue_work_items:s.workItems.filter((item:any)=>{
          const due=Date.parse(item.due_at||"");
          const terminal=["completed","closed","cancelled"].includes(String(item.status||"").toLowerCase());
          return item.project_id===p.id&&!terminal&&Number.isFinite(due)&&due<Date.now();
        }).length,
        open_exceptions:s.workItems.filter((item:any)=>item.project_id===p.id&&(item.status==="blocked"||item.status==="submitted")).length,
      },
      demo:true,
    }));
    return ok(res,{projects,dataFreshness:s.updatedAt||s.seededAt||null,demo:true,simulationOnly:true,unconfiguredDomains:["shipments","loading","voyages","nominations","portCalls","documents"]});
  });

  app.get("/api/v1/projects/:projectId/progress-summary", (req: Request, res: Response) => {
    if(!demoRequireProjectPermission(req,res,"project.tasks.view")) return;
    if(!demoRequireProjectPermission(req,res,"operations.view")) return;
    const project=projectById(String(req.params.projectId||""));
    if(!project||!canDemoUserAccessProject((req as any).demo.session,project)) return res.status(404).json({error:"Project not found",code:"DEMO_PROJECT_NOT_FOUND",demo:true});
    const s=getDemoState() as any;
    const workItems=s.workItems.filter((item:any)=>item.project_id===project.id).map((item:any)=>{
      const due=Date.parse(item.due_at||"");
      const terminal=["completed","closed","cancelled"].includes(String(item.status||"").toLowerCase());
      return {...item,is_overdue:!terminal&&Number.isFinite(due)&&due<Date.now()};
    });
    return ok(res,{
      projectId:project.id,
      ...demoProjectProgressSummary(project,workItems,s.quantityReconciliations),
      scheduleBaseline:{status:"unconfigured"},
      demo:true,
      simulationOnly:true,
    });
  });

  app.get("/api/v1/funder/shared-reports", (req: Request, res: Response) => {
    const user=(req as any).user;
    if(user?.role!=="funder") return res.status(403).json({error:"Funder role required",code:"DEMO_FUNDER_REQUIRED",demo:true});
    if(!demoRequireProjectPermission(req,res,"funder.view")) return;
    const projectId=String(req.query.projectId||"");
    const project=projectById(projectId);
    if(!project||!canDemoUserAccessProject((req as any).demo.session,project)) return res.status(404).json({error:"Project not found",code:"DEMO_PROJECT_NOT_FOUND",demo:true});
    const s=getDemoState() as any;
    const reports=s.funderReportShares
      .filter((share:any)=>share.project_id===projectId&&share.funder_user_id===user.id&&!share.revoked_at)
      .flatMap((share:any)=>{
        const report=s.reportRuns.find((run:any)=>run.id===share.report_run_id&&run.project_id===projectId&&run.status==="completed"&&String(run.file_reference||"").trim());
        if(!report)return [];
        return [{
          id:report.id,
          templateId:report.template_id,
          templateVersion:report.template_version,
          fileReference:report.file_reference,
          reportPayload:report.report_payload,
          sharedAt:share.shared_at,
          generatedAt:report.generated_at,
        }];
      });
    return ok(res,{reports,demo:true,simulationOnly:true,financeDetailsExcluded:true});
  });

  app.get("/api/v1/projects/:projectId/funder/report-shares", (req: Request, res: Response) => {
    if(!demoRequireProjectPermission(req,res,"project.members.manage")) return;
    const projectId=String(req.params.projectId||"");
    const s=getDemoState() as any;
    const shares=s.funderReportShares.filter((share:any)=>share.project_id===projectId).map((share:any)=>{
      const funder=listDemoUsers().find((candidate:any)=>candidate.id===share.funder_user_id);
      const report=s.reportRuns.find((run:any)=>run.id===share.report_run_id);
      return {
        id:share.id,project_id:share.project_id,report_run_id:share.report_run_id,
        funder_user_id:share.funder_user_id,funder_email:funder?.email||null,
        report_status:report?.status||null,shared_at:share.shared_at,revoked_at:share.revoked_at||null,
        revoke_reason:share.revoke_reason||null,
      };
    });
    return ok(res,{shares,demo:true,simulationOnly:true});
  });

  app.post("/api/v1/projects/:projectId/funder/report-shares", (req: Request, res: Response) => {
    if(!demoRequireProjectPermission(req,res,"project.members.manage")) return;
    const projectId=String(req.params.projectId||"");
    const reportRunId=String(req.body?.reportRunId||"");
    const funderUserId=String(req.body?.funderUserId||"");
    if(!reportRunId||!funderUserId) return res.status(400).json({error:"reportRunId and funderUserId are required.",code:"DEMO_FUNDER_SHARE_INPUT_INVALID",demo:true});
    const s=getDemoState() as any;
    const report=s.reportRuns.find((run:any)=>run.id===reportRunId&&run.project_id===projectId&&run.status==="completed"&&String(run.file_reference||"").trim());
    if(!report) return res.status(409).json({error:"Only a completed report artifact in this Project can be shared.",code:"REPORT_NOT_SHAREABLE",demo:true});
    const recipient=listDemoUsers().find((candidate:any)=>candidate.id===funderUserId);
    const project=projectById(projectId);
    if(!recipient||recipient.role!=="funder"||recipient.isActive!==true||!project||
       !Array.isArray(project.assigned_user_ids)||!project.assigned_user_ids.includes(funderUserId)||
       !demoPermissionsForRole("funder").includes("funder.view")) {
      return res.status(400).json({error:"Recipient must have an active Funder assignment with funder.view in this Project.",code:"FUNDER_ASSIGNMENT_REQUIRED",demo:true});
    }
    const duplicate=s.funderReportShares.find((share:any)=>share.project_id===projectId&&share.report_run_id===reportRunId&&share.funder_user_id===funderUserId&&!share.revoked_at);
    if(duplicate) return res.status(409).json({error:"This report is already shared with this Funder.",code:"FUNDER_REPORT_ALREADY_SHARED",demo:true});
    const share={
      id:"SD-FUNDER-SHARE-"+String(s.funderReportShares.length+1).padStart(3,"0"),
      project_id:projectId,report_run_id:reportRunId,funder_user_id:funderUserId,
      shared_by:(req as any).user?.id||null,shared_at:new Date().toISOString(),
      revoked_by:null,revoked_at:null,revoke_reason:null,simulation_only:true,demo:true,
    };
    s.funderReportShares.push(share);
    touchDemoState();
    return created(res,{share,demo:true,simulationOnly:true});
  });

  app.patch("/api/v1/projects/:projectId/funder/report-shares/:shareId/revoke", (req: Request, res: Response) => {
    if(!demoRequireProjectPermission(req,res,"project.members.manage")) return;
    const projectId=String(req.params.projectId||"");
    const shareId=String(req.params.shareId||"");
    const reason=String(req.body?.reason||"").trim();
    if(reason.length<5) return res.status(400).json({error:"A revocation reason of at least five characters is required.",code:"DEMO_FUNDER_REVOKE_REASON_REQUIRED",demo:true});
    const s=getDemoState() as any;
    const share=s.funderReportShares.find((candidate:any)=>candidate.id===shareId&&candidate.project_id===projectId&&!candidate.revoked_at);
    if(!share) return res.status(404).json({error:"Active Funder report share not found.",code:"FUNDER_SHARE_NOT_FOUND",demo:true});
    share.revoked_by=(req as any).user?.id||null;
    share.revoked_at=new Date().toISOString();
    share.revoke_reason=reason;
    touchDemoState();
    return ok(res,{share,revoked:true,demo:true,simulationOnly:true});
  });

  app.get("/api/v1/kpis", (req,res)=>{ if(!demoRequireAnyPermission(req,res,["reports.view","operations.view","logistics.view","finance.view","inventory.view","warehouse.view"])) return; ok(res,{kpis:[],demo:true,note:"No synthetic KPI records seeded."}); });

  // Simulation & Training Center — isolated, synthetic, evidence-backed progress
  const trainingScenarios = [
    {id:"export-readiness",title:"Project readiness and document hand-off",description:"Practice PM ownership, task assignment, document metadata capture and independent document review.",steps:[
      {id:"pm-appointment",label:"Confirm active PM appointment and Project ownership",roleCodes:["pm"],evidenceHint:"The selected Project is owned by an actively appointed PM."},
      {id:"work-item-assigned",label:"Verify an assigned Project work item",roleCodes:["pm","project_admin"],evidenceHint:"A Project work item is assigned to a user."},
      {id:"document-metadata",label:"Capture required document metadata",roleCodes:["document_officer"],evidenceHint:"Document metadata is linked to the Project requirement."},
      {id:"document-reviewed",label:"Complete an independent document review",roleCodes:["document_officer"],evidenceHint:"A document has reached an approved, rejected, or needs-correction review state."}
    ]},
    {id:"document-exception-recovery",title:"Document exception and recovery",description:"Practice a documented correction loop and final review; file storage remains disabled.",steps:[
      {id:"document-exception",label:"Record a document exception",roleCodes:["document_officer"],evidenceHint:"A document is rejected or marked needs-correction with a reason."},
      {id:"document-resubmitted",label:"Return corrected evidence to review",roleCodes:["document_officer"],evidenceHint:"A document has returned to in-review state."},
      {id:"document-final-review",label:"Record final independent review",roleCodes:["document_officer"],evidenceHint:"A document is approved after the correction loop."}
    ]},
    {id:"canonical-role-task-handoff",title:"Canonical role task inbox and hand-off",description:"All canonical Project roles practice the assigned task: acknowledge, start, submit, and PM review. Tasks and evidence are synthetic; unavailable domain workflows remain explicitly unavailable.",steps:CANONICAL_ROLE_TEMPLATES.filter((template:any)=>template.scope==="project"&&template.classification==="internal").map((template:any)=>({id:`role-task-${template.code}`,label:`Progress assigned training task — ${template.label}`,roleCodes:[template.code],evidenceHint:"The role-specific seeded task is assigned and has been acknowledged, started, submitted, resolved, or closed."}))},
    {id:"external-portal-scope",title:"External partner portal scope",description:"Buyer, Supplier, and Funder personas verify only their assigned Project/partner portal view; these read-only personas are not assigned operational task inboxes.",steps:[
      {id:"portal-buyer-scope",label:"Verify Buyer portal is limited to its own contract/shipment",roleCodes:["buyer"],evidenceHint:"Buyer persona maps to the Project Buyer and can access its own partner view."},
      {id:"portal-supplier-scope",label:"Verify Supplier portal is limited to its own participation",roleCodes:["supplier"],evidenceHint:"Supplier persona is assigned to this Project and can access its scoped portal."},
      {id:"portal-funder-scope",label:"Verify Funder read-only Project report boundary",roleCodes:["funder"],evidenceHint:"Funder is assigned to the Project and has read-only portal scope; no task assignment or payment execution."}
    ]}
  ];
  const evaluateTrainingStep=(stepId:string,project:any,user:any,session:any)=>{
    const state=getDemoState();
    if(stepId==="pm-appointment")return !!project.pm_user_id&&isDemoPmAppointed(project.pm_user_id);
    if(stepId==="work-item-assigned")return state.workItems.some((x:any)=>x.project_id===project.id&&!!x.assignee_user_id);
    if(stepId==="document-metadata")return state.exportDocuments.some((x:any)=>x.project_id===project.id&&!!x.project_requirement_id&&!!x.original_filename);
    if(stepId==="document-reviewed")return state.exportDocuments.some((x:any)=>x.project_id===project.id&&["approved","rejected","needs_correction"].includes(x.status));
    if(stepId==="document-exception")return state.exportDocuments.some((x:any)=>x.project_id===project.id&&["rejected","needs_correction"].includes(x.status)&&!!String(x.notes||"").trim());
    if(stepId==="document-resubmitted")return state.exportDocuments.some((x:any)=>x.project_id===project.id&&x.status==="in_review");
    if(stepId==="document-final-review")return state.exportDocuments.some((x:any)=>x.project_id===project.id&&x.status==="approved");
    if(stepId.startsWith("role-task-")){
      const roleCode=stepId.slice("role-task-".length);
      const roleUser=state.users[roleCode];
      return !!roleUser&&state.workItems.some((x:any)=>x.project_id===project.id&&x.owner_role_code===roleCode&&x.assignee_user_id===roleUser.id&&["acknowledged","in_progress","submitted","resolved","closed"].includes(x.status));
    }
    if(stepId==="portal-buyer-scope")return user?.role==="buyer"&&!!user?.buyerId&&project.buyer_id===user.buyerId&&canDemoUserAccessProject(session,project);
    if(stepId==="portal-supplier-scope")return user?.role==="supplier"&&!!user?.supplierId&&Array.isArray(project.supplier_ids)&&project.supplier_ids.includes(user.supplierId)&&canDemoUserAccessProject(session,project);
    if(stepId==="portal-funder-scope")return user?.role==="funder"&&canDemoUserAccessProject(session,project)&&Array.isArray(project.assigned_user_ids)&&project.assigned_user_ids.includes(user.id);
    return false;
  };
  app.get("/api/v1/demo/training/scenarios",(req,res)=>ok(res,{scenarios:trainingScenarios.map((s:any)=>({...s,stepCount:s.steps.length})),demo:true,readOnly:true}));
  app.post("/api/v1/demo/training/runs",(req,res)=>{
    if((req as any).user?.role!=="admin")return res.status(403).json({error:"Simulation Trainer/Admin required",code:"DEMO_TRAINER_REQUIRED",demo:true});
    const scenario=trainingScenarios.find((s:any)=>s.id===req.body?.scenarioId);
    if(!scenario)return res.status(404).json({error:"Training scenario not found",code:"DEMO_TRAINING_SCENARIO_NOT_FOUND",demo:true});
    const projectId=String(req.body?.projectId||"");const project=projectById(projectId);
    if(!project)return res.status(400).json({error:"Project context is required",code:"DEMO_TRAINING_PROJECT_REQUIRED",demo:true});
    const run={id:nextDemoId("TRAINING"),scenario_id:scenario.id,scenario_title:scenario.title,project_id:project.id,started_by_user_id:(req as any).user.id,status:"in_progress",step_results:[],participants:[],created_at:new Date().toISOString(),updated_at:new Date().toISOString(),demo:true};
    getDemoState().trainingRuns.unshift(run);touchDemoState();created(res,{run,demo:true});
  });
  app.get("/api/v1/demo/training/runs",(req,res)=>{
    const user=(req as any).user;const visible=new Set(visibleDemoProjects((req as any).demo.session).map((p:any)=>p.id));
    const runs=getDemoState().trainingRuns.filter((r:any)=>user?.role==="admin"||visible.has(r.project_id));
    ok(res,{runs,demo:true});
  });
  app.post("/api/v1/demo/training/runs/:runId/steps/:stepId/complete",(req,res)=>{
    const state=getDemoState();const run=state.trainingRuns.find((x:any)=>x.id===req.params.runId);
    if(!run)return res.status(404).json({error:"Training run not found",code:"DEMO_TRAINING_RUN_NOT_FOUND",demo:true});
    const project=projectById(run.project_id);const session=(req as any).demo.session;const user=(req as any).user;
    if(!project||!canDemoUserAccessProject(session,project))return res.status(404).json({error:"Training run not found",code:"DEMO_TRAINING_RUN_NOT_FOUND",demo:true});
    const scenario=trainingScenarios.find((s:any)=>s.id===run.scenario_id);
    if(!scenario)return res.status(404).json({error:"Training scenario not found",code:"DEMO_TRAINING_SCENARIO_NOT_FOUND",demo:true});
    const step=scenario.steps.find((x:any)=>x.id===req.params.stepId);
    if(!step)return res.status(404).json({error:"Training step not found",code:"DEMO_TRAINING_STEP_NOT_FOUND",demo:true});
    const trainingRoleCode=user?.role==="pm_secondary"?"pm":user?.role==="warehouse"?"warehouse_manager":user?.role;
    if(user?.role!=="admin"&&!step.roleCodes.includes(trainingRoleCode))return res.status(403).json({error:"Persona is not authorized for this training step",code:"DEMO_TRAINING_ROLE_REQUIRED",requiredRoles:step.roleCodes,demo:true});
    const results=Array.isArray(run.step_results)?run.step_results:[];
    const prior=results.find((x:any)=>x.step_id===step.id&&x.result==="pass");
    if(prior)return ok(res,{run,stepResult:prior,idempotentReplay:true,demo:true});
    const outcome=String(req.body?.result||"pass");
    const note=String(req.body?.note||"").trim();
    if(outcome==="fail"){
      if(note.length<5)return res.status(400).json({error:"Failure evidence note must be at least 5 characters",code:"DEMO_TRAINING_NOTE_REQUIRED",demo:true});
    }else if(outcome!=="pass")return res.status(400).json({error:"Invalid training result",code:"DEMO_TRAINING_RESULT_INVALID",demo:true});
    const ready=evaluateTrainingStep(step.id,project,user,session);
    if(outcome==="pass"&&!ready)return res.status(409).json({error:"Training step precondition not satisfied",code:"DEMO_TRAINING_STEP_NOT_READY",stepId:step.id,evidenceHint:step.evidenceHint,demo:true});
    const stepResult={id:nextDemoId("TRAINING-RESULT"),step_id:step.id,step_label:step.label,role_code:trainingRoleCode||null,actor_user_id:user?.id||null,result:outcome,note:note||null,observed_ready:ready,completed_at:new Date().toISOString(),demo:true};
    results.push(stepResult);run.step_results=results;
    if(user?.id&&!run.participants.includes(user.id))run.participants.push(user.id);
    run.status=scenario.steps.every((s:any)=>results.some((x:any)=>x.step_id===s.id&&x.result==="pass"))?"completed":"in_progress";
    run.updated_at=new Date().toISOString();
    state.events.unshift({id:nextDemoId("EVENT"),event_type:"training_step_recorded",training_run_id:run.id,project_id:run.project_id,step_id:step.id,actor_user_id:user?.id||null,result:outcome,observed_ready:ready,server_timestamp:stepResult.completed_at,demo:true});
    touchDemoState();ok(res,{run,stepResult,demo:true});
  });

  // Documents/storage (simulated, no real storage)
  app.get("/api/v1/projects/:projectId/document-requirements", (req,res)=>{ if(!demoRequireProjectPermission(req,res,"documents.view")) return; const user=(req as any).user;const rows=getDemoState().documentRequirements.filter((d:any)=>d.project_id===req.params.projectId);ok(res,{documentRequirements:user?.role==="buyer"||user?.role==="supplier"?rows.map(demoExternalRequirementProjection):rows,demo:true}); });
  app.get("/api/v1/projects/:projectId/documents", (req,res)=>{ if(!demoRequireProjectPermission(req,res,"documents.view")) return; const user=(req as any).user;const rows=getDemoState().exportDocuments.filter((d:any)=>d.project_id===req.params.projectId);ok(res,{documents:user?.role==="buyer"||user?.role==="supplier"?rows.map(demoExternalDocumentProjection):rows,demo:true}); });
  app.post("/api/v1/projects/:projectId/documents", (req,res)=>{ if(!demoRequireProjectPermission(req,res,"documents.create")) return; const s=getDemoState(); const b=req.body||{}; const reqDoc=s.documentRequirements.find((r:any)=>r.id===b.projectRequirementId && r.project_id===req.params.projectId); if(!reqDoc) return res.status(404).json({error:"Requirement not found",demo:true}); const doc={id:nextDemoId("DOC"), project_id:req.params.projectId, project_requirement_id:b.projectRequirementId, file_reference:b.fileReference, object_key:b.objectKey||null, original_filename:b.originalFilename, mime_type:b.mimeType||null, sha256_checksum:b.sha256Checksum||null, version_no:b.versionNo??1, status:"uploaded", uploaded_by:(req as any).user?.id||null, reviewed_by:null, uploaded_at:new Date().toISOString(), reviewed_at:null, expiry_date:b.expiryDate||null, notes:b.notes||null, created_at:new Date().toISOString(), updated_at:new Date().toISOString(), country_requirement_id:reqDoc.country_requirement_id, country_code:reqDoc.country_code, document_code:reqDoc.document_code, document_name:reqDoc.document_name}; s.exportDocuments.unshift(doc); touchDemoState(); created(res,{document:doc,demo:true,note:"Simulated document metadata only (no file storage in demo)."}); });
  app.patch("/api/v1/documents/:id", (req,res)=>{ if(!demoRequireProjectPermission(req,res,"documents.review")) return; const s=getDemoState(); const d=s.exportDocuments.find((x:any)=>x.id===req.params.id); if(!d) return res.status(404).json({error:"Document not found",demo:true}); const assignedProject=projectById(d.project_id); if(!assignedProject||!canDemoUserAccessProject((req as any).demo.session,assignedProject)) return res.status(404).json({error:"Document not found",demo:true}); const transitions: Record<string,string[]> = { uploaded:["in_review"], in_review:["approved","rejected","needs_correction"], needs_correction:["in_review"] }; if(req.body?.status){ const allowed=transitions[d.status]||[]; if(!["uploaded","in_review","approved","rejected","needs_correction","expired"].includes(req.body.status)) return res.status(400).json({error:"Invalid document status",code:"DEMO_INVALID_DOCUMENT_STATUS",demo:true}); if(!allowed.includes(req.body.status)) return res.status(409).json({error:"Invalid document status transition",code:"DEMO_DOCUMENT_TRANSITION_INVALID",from:d.status,to:req.body.status,demo:true}); if(req.body.status==="rejected"&&!String(req.body.notes||"").trim()) return res.status(400).json({error:"Rejection note is required",code:"DEMO_REJECTION_NOTE_REQUIRED",demo:true}); d.status=req.body.status; d.reviewed_by=(req as any).user?.id||null; d.reviewed_at=new Date().toISOString(); } if(req.body?.notes!==undefined) d.notes=req.body.notes; d.updated_at=new Date().toISOString(); touchDemoState(); ok(res,{document:d,demo:true}); });
  app.get("/api/v1/storage/status", (req,res)=>{ if(!demoRequireAnyPermission(req,res,["documents.view","documents.create"])) return; ok(res,{available:false,bucket:"pke-private-documents",reason:"NOT AVAILABLE IN DEMO: private storage is disabled in manual trial mode.",demo:true}); });
  app.post("/api/v1/storage/presigned-upload", (_req,res)=>notInDemo(res,"storage presigned upload"));
  app.get("/api/v1/storage/presigned-download/*objectKey", (_req,res)=>notInDemo(res,"storage presigned download"));

  // Compliance/admin-ish reads

  // Generic demo-safe fallbacks for common lists used by UI
  const emptyList = (key: string, permissions: string[] = []) => (req: Request, res: Response) => { if(permissions.length&&!demoRequireAnyPermission(req,res,permissions)) return; ok(res, { [key]: [], demo: true, note: "No synthetic records seeded for this feature." }); };
  const visibleTripsFor = (req:Request) => {
    const user=(req as any).user, projectId=String(req.query.projectId||req.query.project_id||"");
    return getDemoState().truckTrips.filter((trip:any)=>{
      if(projectId&&trip.project_id!==projectId)return false;
      return tripActorAllowed(user,trip);
    });
  };
  const tripActorAllowed = (user:any,trip:any) => user?.isAdmin===true
    || user?.role==="platform_admin" || user?.role==="project_admin"
    || user?.role==="transport_manager" || user?.role==="dispatcher"
    || user?.role==="field_manager" || user?.role==="checker"
    || (user?.role==="transporter"&&trip.transporter_user_id===user.id)
    || (user?.role==="driver"&&trip.driver_user_id===user.id)
    || (user?.role==="warehouse_manager"&&trip.warehouse_user_id===user.id)
    || (user?.role==="warehouse_officer"&&trip.warehouse_officer_user_id===user.id);
  app.get("/api/v1/truck-trips", (req,res)=>{
    if(!demoRequireAnyPermission(req,res,["logistics.view","dispatch.view","warehouse.view","warehouse.receipt.create"]))return;
    const truckTrips=visibleTripsFor(req).map((trip:any)=>({...trip,trackingEvents:getDemoState().trackingEvents.filter((event:any)=>event.trip_id===trip.id)}));
    ok(res,{truckTrips,count:truckTrips.length,scope:"assigned-trip-only-for-external-personas",demo:true});
  });
  app.get("/api/v1/truck-trips/:id", (req,res)=>{
    const trip=getDemoState().truckTrips.find((row:any)=>row.id===req.params.id);
    if(!trip||!tripActorAllowed((req as any).user,trip))return res.status(404).json({error:"Trip not found",code:"DEMO_TRIP_NOT_FOUND",demo:true});
    if(!demoRequireAnyPermission(req,res,["logistics.view","dispatch.view","record_truck_trips","verify_checkpoints","warehouse.view","warehouse.receipt.create"]))return;
    ok(res,{truckTrip:trip,trackingEvents:getDemoState().trackingEvents.filter((event:any)=>event.trip_id===trip.id),demo:true});
  });
  app.patch("/api/v1/truck-trips/:id", (req,res)=>{
    const user=(req as any).user,trip=getDemoState().truckTrips.find((row:any)=>row.id===req.params.id);
    if(!trip||!tripActorAllowed(user,trip))return res.status(404).json({error:"Trip not found",code:"DEMO_TRIP_NOT_FOUND",demo:true});
    if(!demoRequireProjectPermission(req,res,"dispatch.update"))return;
    const nextStatus=String(req.body?.status||"");
    const allowed:Record<string,string[]>={assigned:["cancelled"],in_transit:["delayed","cancelled"],delayed:["in_transit","cancelled"],arrived:[],cancelled:[]};
    if(!allowed[trip.status]?.includes(nextStatus))return res.status(409).json({error:"Invalid trip state transition",code:"DEMO_TRIP_TRANSITION_INVALID",demo:true});
    trip.status=nextStatus;trip.updated_at=new Date().toISOString();touchDemoState();
    ok(res,{truckTrip:trip,demo:true});
  });
  app.get("/api/v1/transport-legs", emptyList("transportLegs",["logistics.view"]));
  app.get("/api/v1/tracking-events", (req,res)=>{
    if(!demoRequireAnyPermission(req,res,["logistics.view","shipment.event.create","record_truck_trips","verify_checkpoints","warehouse.view","warehouse.receipt.create"]))return;
    const trips=visibleTripsFor(req),ids=new Set(trips.map((trip:any)=>trip.id));
    ok(res,{trackingEvents:getDemoState().trackingEvents.filter((event:any)=>ids.has(event.trip_id)),demo:true});
  });
  app.post("/api/v1/tracking-events", (req,res)=>{
    const user=(req as any).user,body=req.body||{},trip=getDemoState().truckTrips.find((row:any)=>row.id===String(body.tripId||body.trip_id||""));
    if(!trip||!tripActorAllowed(user,trip))return res.status(404).json({error:"Trip not found",code:"DEMO_TRIP_NOT_FOUND",demo:true});
    const eventType=String(body.eventType||body.event_type||"");
    const checkerEvent=eventType==="checkpoint_verified";
    const warehouseReceiptEvent=eventType==="receipt";
    const requiredPermission=checkerEvent?"verify_checkpoints":warehouseReceiptEvent?"warehouse.receipt.create":"record_truck_trips";
    if(!demoRequireProjectPermission(req,res,requiredPermission))return;
    const allowedTypes=checkerEvent?["checkpoint_verified"]:warehouseReceiptEvent?["receipt"]:["departure","checkpoint","arrival","weighbridge","exception"];
    if(!allowedTypes.includes(eventType)||typeof body.description!=="string"||!body.description.trim()||body.description.trim().length>1000)
      return res.status(400).json({error:"Invalid synthetic tracking event",code:"DEMO_TRACKING_EVENT_INVALID",demo:true});
    if(checkerEvent&&user?.role!=="checker")
      return res.status(403).json({error:"Only an independent Checker persona may verify a checkpoint",code:"DEMO_CHECKER_ROLE_REQUIRED",demo:true});
    if(warehouseReceiptEvent&&!["warehouse_manager","warehouse_officer"].includes(String(user?.role||"")))
      return res.status(403).json({error:"Only the assigned Warehouse persona may record receipt",code:"DEMO_WAREHOUSE_ROLE_REQUIRED",demo:true});
    const event={id:nextDemoId("TRACK-EVENT"),project_id:trip.project_id,trip_id:trip.id,event_type:eventType,description:body.description.trim(),actor_user_id:user.id,recorded_at:new Date().toISOString(),server_timestamp:new Date().toISOString(),source:"manual_trial_synthetic",demo:true};
    getDemoState().trackingEvents.unshift(event);
    if(eventType==="departure")trip.status="in_transit";
    if(eventType==="arrival")trip.status="arrived";
    if(eventType==="receipt")trip.status="received";
    trip.updated_at=new Date().toISOString();touchDemoState();
    return created(res,{trackingEvent:event,truckTrip:trip,demo:true});
  });
  app.get("/api/v1/tracking-events/trip/:tripId", (req,res)=>{
    const trip=getDemoState().truckTrips.find((row:any)=>row.id===req.params.tripId);
    if(!trip||!tripActorAllowed((req as any).user,trip))return res.status(404).json({error:"Trip not found",code:"DEMO_TRIP_NOT_FOUND",demo:true});
    if(!demoRequireAnyPermission(req,res,["logistics.view","dispatch.view","record_truck_trips","verify_checkpoints","warehouse.view","warehouse.receipt.create"]))return;
    ok(res,{trackingEvents:getDemoState().trackingEvents.filter((event:any)=>event.trip_id===trip.id),demo:true});
  });
  app.get("/api/v1/warehouse-receipts", (req,res)=>{
    if(!demoRequireAnyPermission(req,res,["warehouse.view","warehouse.receipt.create"]))return;
    const tripIds=new Set(visibleTripsFor(req).map((trip:any)=>trip.id));
    const warehouseReceipts=getDemoState().warehouseReceipts.filter((receipt:any)=>tripIds.has(receipt.trip_id));
    ok(res,{warehouseReceipts,count:warehouseReceipts.length,demo:true,scope:"assigned-trip-warehouse-receipts"});
  });
  app.post("/api/v1/warehouse-receipts", (req,res)=>{
    const user=(req as any).user,body=req.body||{},trip=getDemoState().truckTrips.find((row:any)=>row.id===String(body.tripId||body.trip_id||""));
    if(!trip||!tripActorAllowed(user,trip))return res.status(404).json({error:"Trip not found",code:"DEMO_TRIP_NOT_FOUND",demo:true});
    if(!demoRequireProjectPermission(req,res,"warehouse.receipt.create"))return;
    if(!["warehouse_manager","warehouse_officer"].includes(String(user?.role||"")))return res.status(403).json({error:"Only assigned Warehouse personas may record a receipt",code:"DEMO_WAREHOUSE_ROLE_REQUIRED",demo:true});
    const quantity=Number(body.quantity),unit=String(body.unit||"").toUpperCase(),key=String(body.idempotencyKey||"").trim();
    if(!Number.isFinite(quantity)||quantity<=0||quantity>Number(trip.planned_quantity)*1.5||unit!==String(trip.quantity_unit||"MT")||!key||key.length>160)
      return res.status(400).json({error:"Receipt quantity, unit or idempotency key is invalid",code:"DEMO_RECEIPT_INVALID",demo:true});
    const prior=getDemoState().warehouseReceipts.find((receipt:any)=>receipt.idempotency_key===key);
    if(prior){
      if(prior.trip_id!==trip.id||prior.received_quantity!==quantity||prior.received_by!==user.id)return res.status(409).json({error:"Idempotency key reused with a different receipt payload",code:"DEMO_RECEIPT_IDEMPOTENCY_CONFLICT",demo:true});
      return ok(res,{warehouseReceipt:prior,replay:true,demo:true});
    }
    if(getDemoState().warehouseReceipts.some((receipt:any)=>receipt.trip_id===trip.id))return res.status(409).json({error:"A warehouse receipt is already recorded for this trip; amendments require a separate review workflow.",code:"DEMO_RECEIPT_ALREADY_RECORDED",demo:true});
    const planned=Number(trip.planned_quantity),variance=quantity-planned,variancePercent=planned>0?Math.abs(variance)/planned*100:100;
    const status=variancePercent<=1?"received":"requires_review";
    const receipt={id:nextDemoId("WAREHOUSE-RECEIPT"),project_id:trip.project_id,trip_id:trip.id,receipt_code:"SIM-WR-"+String(getDemoState().warehouseReceipts.length+1).padStart(3,"0"),received_quantity:quantity,planned_quantity:planned,variance_quantity:variance,variance_percent:Number(variancePercent.toFixed(3)),unit,received_by:user.id,received_at:new Date().toISOString(),status,notes:typeof body.notes==="string"?body.notes.trim().slice(0,1000):null,idempotency_key:key,source:"manual_trial_synthetic",demo:true};
    getDemoState().warehouseReceipts.unshift(receipt);
    const event={id:nextDemoId("TRACK-EVENT"),project_id:trip.project_id,trip_id:trip.id,event_type:"receipt",description:"Warehouse receipt "+receipt.receipt_code+" · "+quantity+" "+unit,actor_user_id:user.id,recorded_at:receipt.received_at,server_timestamp:new Date().toISOString(),source:"manual_trial_synthetic",demo:true};
    getDemoState().trackingEvents.unshift(event);
    trip.status=status==="received"?"received":"receipt_exception";trip.updated_at=new Date().toISOString();touchDemoState();
    return created(res,{warehouseReceipt:receipt,trackingEvent:event,truckTrip:trip,demo:true});
  });
  app.get("/api/v1/payment-instructions", emptyList("paymentInstructions",["payment.view"]));
  app.post("/api/v1/payment-instructions", (_req,res)=>res.status(503).json({ error: "Payment execution unavailable in demo (and production fail-closed)", code: "PAYMENT_UNAVAILABLE", demo: true }));
  app.patch("/api/v1/payment-instructions/:id", (_req,res)=>res.status(503).json({ error: "Payment execution unavailable in demo (and production fail-closed)", code: "PAYMENT_UNAVAILABLE", demo: true }));
  app.get("/api/v1/project-export-document-requirements", (req,res)=>{ if (!demoRequireProjectPermission(req,res,"documents.view")) return; const user=(req as any).user;const pid=req.query.projectId as string|undefined; const allowed=new Set(visibleDemoProjects((req as any).demo.session).map((p:any)=>p.id)); const rows=getDemoState().documentRequirements.filter((d:any)=>allowed.has(d.project_id)&&(!pid||d.project_id===pid)); ok(res,{projectExportDocumentRequirements:user?.role==="buyer"||user?.role==="supplier"?rows.map(demoExternalRequirementProjection):rows,demo:true}); });
  app.get("/api/v1/project-export-documents", (req,res)=>{ if (!demoRequireProjectPermission(req,res,"documents.view")) return; const user=(req as any).user;const pid=req.query.projectId as string|undefined; const allowed=new Set(visibleDemoProjects((req as any).demo.session).map((p:any)=>p.id)); const rows=getDemoState().exportDocuments.filter((d:any)=>allowed.has(d.project_id)&&(!pid||d.project_id===pid)); ok(res,{projectExportDocuments:user?.role==="buyer"||user?.role==="supplier"?rows.map(demoExternalDocumentProjection):rows,demo:true}); });
  app.get("/api/v1/users", (req,res)=>{ if((req as any).user?.role!=="platform_admin") return res.status(403).json({error:"Platform Admin role required",code:"DEMO_PLATFORM_ADMIN_REQUIRED",demo:true}); ok(res,{users:listDemoUsers().map((u:any)=>({id:u.id,email:u.email,name:u.name,role:u.role,is_active:u.isActive,neon_auth_user_id:`SIM-${u.id}`})),demo:true,syntheticAuthIds:true}); });
  app.post("/api/v1/admin/users/:id/password-reset", (_req,res)=>notInDemo(res,"admin password reset (Neon Auth disabled in demo)"));
  app.get("/api/v1/roles", (_req,res)=>ok(res,{roles:CANONICAL_ROLE_TEMPLATES.map(r=>({id:`DEMO-ROLE-${r.code}`,code:r.code,label:r.label,name:r.label,domain:r.domain,scope:r.scope,classification:r.classification,permissionCodes:[...r.permissionCodes],restrictions:[...r.restrictions],description:r.restrictions.join(" "),is_active:true})),demo:true,readOnly:true}));
  app.get("/api/v1/role-templates", (_req,res)=>ok(res,{version:1,templates:listProjectRoleTemplates(),note:"Read-only canonical role templates; Manual Trial does not persist activation or custom role changes.",demo:true,readOnly:true}));
  app.get("/api/v1/permissions", (_req,res)=>ok(res,{permissions:getUnknownRolePermissionCodes().map(code=>({id:`DEMO-PERM-${code}`,code,name:code,description:"Synthetic canonical permission code; authorization remains role-template and route enforced.",is_active:true})),demo:true,readOnly:true}));

  // Catch-all for unimplemented demo endpoints
  app.use("/api/v1", (req: Request, res: Response) => {
    return res.status(501).json({ error: "NOT AVAILABLE IN DEMO", code: "DEMO_NOT_IMPLEMENTED", path: req.path, method: req.method, demo: true });
  });
}



