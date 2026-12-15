import express from "express";
import { beforeAll, afterAll, beforeEach, describe, expect, it } from "vitest";
import { registerDemoApiRoutes } from "./routes.ts";
import { getDemoState, resetDemoState } from "./store.ts";
import { CANONICAL_ROLE_TEMPLATES } from "../role-catalogue.ts";
import { mapSd176ScenarioToManualTrial } from "./sd176-api-adapter.ts";
import { runSd176Backtest, SD176_BACKTEST_CASES } from "../simulation/sd176-backtest.ts";

let server: any;
let baseUrl = "";
async function request(path: string, init: RequestInit = {}) {
  const response = await fetch(baseUrl + path, {
    ...init,
    headers: { ...(init.headers || {}), ...(init.body ? { "content-type": "application/json" } : {}) },
  });
  const body = await response.json().catch(() => null);
  return { status: response.status, body, headers: response.headers };
}
async function login(role: string) {
  const result = await request("/api/v1/demo/login", { method: "POST", body: JSON.stringify({ role }) });
  expect(result.status).toBe(200);
  return result.body.token as string;
}
function auth(token: string, init: RequestInit = {}): RequestInit {
  return { ...init, headers: { ...(init.headers || {}), authorization: `Bearer ${token}` } };
}

describe("Manual Trial Mode HTTP integration — in-memory only", () => {
  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    registerDemoApiRoutes(app);
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });
    const address = server.address();
    baseUrl = `http://127.0.0.1:${address.port}`;
  });
  afterAll(async () => {
    if (server) await new Promise<void>(resolve => server.close(() => resolve()));
  });
  beforeEach(() => resetDemoState());

  it("rejects forged role tokens and invalidates issued sessions after reset", async () => {
    const forgedAdmin = await request("/api/v1/projects", auth("demo.admin.not-a-issued-token"));
    expect(forgedAdmin.status).toBe(401);
    expect(forgedAdmin.body.code).toBe("DEMO_AUTH_REQUIRED");

    const issuedAdmin = await login("admin");
    expect((await request("/api/v1/projects", auth(issuedAdmin))).status).toBe(200);
    const reset = await request("/api/v1/demo/reset", auth(issuedAdmin, { method: "POST", body: "{}" }));
    expect(reset.status).toBe(200);
    const revoked = await request("/api/v1/projects", auth(issuedAdmin));
    expect(revoked.status).toBe(401);
    expect(revoked.body.code).toBe("DEMO_AUTH_REQUIRED");
  });

  it("exposes demo status and requires bearer authentication for protected routes", async () => {
    const status = await request("/api/v1/demo/status");
    expect(status.status).toBe(200);
    expect(status.body).toMatchObject({ demo: true, neon: "disabled", persistence: "in-memory-refresh-safe" });
    const unauth = await request("/api/v1/projects");
    expect(unauth.status).toBe(401);
    expect(unauth.body.code).toBe("DEMO_AUTH_REQUIRED");
  });

  it("offers all canonical role personas and keeps Platform Admin distinct from simulation trainer", async () => {
    const users = await request("/api/v1/demo/users");
    const canonicalCodes = ["platform_admin","project_admin","pm","internal_auditor","procurement","pks_site_manager","supplier","buyer","contract_manager","production_manager","packing_supervisor","qc_officer","qa_manager","laboratory_officer","hse_officer","warehouse_manager","warehouse_officer","inventory_controller","transport_manager","dispatcher","transporter","checker","driver","master_of_loading","loading_supervisor","loading_operator","terminal_representative","shipping_agent","marine_surveyor","ship_master","finance","accounting","accounting_checker","cashier","funder","document_officer","external_provider","field_manager","regulatory_compliance_officer","viewer"];
    const personaKeys=users.body.users.map((u:any)=>u.personaKey);
    expect(users.body.users).toHaveLength(43);
    expect(new Set(personaKeys).size).toBe(43);
    expect(personaKeys).toContain("pm_secondary");
    for (const role of canonicalCodes) {
      const loginResult = await request("/api/v1/demo/login", { method: "POST", body: JSON.stringify({ role }) });
      expect(loginResult.status, role).toBe(200);
      expect(loginResult.body.user.role, role).toBe(role);
      const token=loginResult.body.token as string;
      const roleIdentity=await request("/api/v1/me",auth(token));
      expect(roleIdentity.body.user.role,role).toBe(role);
      expect(roleIdentity.body.user.permissions,role).toContain("project.view");
      const roleProjects=await request("/api/v1/projects",auth(token));
      expect(roleProjects.body.projects,role).toHaveLength(1);
      const projectCreate=await request("/api/v1/projects",auth(token,{method:"POST",body:JSON.stringify({name:"Role create gate "+role,targetQuantity:10,settlementUnit:"MT"})}));
      expect(projectCreate.status,role).toBe(role==="pm"?201:403);
      if(role==="pm") {
        expect(projectCreate.body.project).toMatchObject({status:"draft",commercial_basis_status:"pending"});
        expect(getDemoState().events.some((e:any)=>e.event_type==="demo_project_skeleton_created"&&e.project_id===projectCreate.body.project.id&&e.actor_user_id===roleIdentity.body.user.id)).toBe(true);
      }
      if(role!=="pm") expect(projectCreate.body.code,role).toBe("DEMO_PM_APPOINTMENT_REQUIRED");
      const resetAttempt=await request("/api/v1/demo/reset",auth(token,{method:"POST",body:"{}"}));
      expect(resetAttempt.status,role).toBe(403);
      expect(resetAttempt.body.code,role).toBe("DEMO_ADMIN_REQUIRED");
    }
    const secondaryPm = await login("pm_secondary");
    const secondaryIdentity = await request("/api/v1/me", auth(secondaryPm));
    expect(secondaryIdentity.body.user.personaKey).toBe("pm_secondary");
    expect(secondaryIdentity.body.user.role).toBe("pm");
    const platformAdmin = await login("platform_admin");
    const platformProjects = await request("/api/v1/projects", auth(platformAdmin));
    expect(platformProjects.body.projects).toHaveLength(2); // baseline plus the canonical PM persona's created Project
    expect((await request("/api/v1/projects/DEMO-PROJECT-0001",auth(platformAdmin))).status).toBe(200);
    const platformIdentity=await request("/api/v1/me",auth(platformAdmin));
    expect(platformIdentity.body.user.platformAdmin).toBe(true);
    expect(platformIdentity.body.user.projectMemberships).toHaveLength(0);
    const platformReset = await request("/api/v1/demo/reset", auth(platformAdmin, { method: "POST", body: "{}" }));
    expect(platformReset.status).toBe(403);
    const projectAdmin = await login("project_admin");
    const projectReset = await request("/api/v1/demo/reset", auth(projectAdmin, { method: "POST", body: "{}" }));
    expect(projectReset.status).toBe(403);
    const projectAdminCreate = await request("/api/v1/projects",auth(projectAdmin,{method:"POST",body:JSON.stringify({name:"Project Admin must not create"})}));
    expect(projectAdminCreate.status).toBe(403);
    expect(projectAdminCreate.body.code).toBe("DEMO_PM_APPOINTMENT_REQUIRED");
    const platformCreate = await request("/api/v1/projects",auth(platformAdmin,{method:"POST",body:JSON.stringify({name:"Platform role must not create"})}));
    expect(platformCreate.status).toBe(403);
    expect(platformCreate.body.code).toBe("DEMO_PM_APPOINTMENT_REQUIRED");
  });

  it("scopes PM personas to assigned Projects and proves one PM can manage multiple Projects", async () => {
    const pm1 = await login("pm");
    const pm1Projects = await request("/api/v1/projects", auth(pm1));
    expect(pm1Projects.body.projects.map((p:any)=>p.id)).toEqual(["DEMO-PROJECT-0001"]);
    const created1 = await request("/api/v1/projects", auth(pm1, { method: "POST", body: JSON.stringify({ name: "PM1 Second Project", targetQuantity: 40, settlementUnit: "MT" }) }));
    expect(created1.status).toBe(201);
    const pm1Identity = await request("/api/v1/me", auth(pm1));
    expect(created1.body.project.pm_user_id).toBe(pm1Identity.body.user.id);
    const pm1After = await request("/api/v1/projects", auth(pm1));
    expect(pm1After.body.projects).toHaveLength(2);

    const pm2 = await login("pm_secondary");
    const pm2Identity = await request("/api/v1/me", auth(pm2));
    expect((await request("/api/v1/projects", auth(pm2))).body.projects).toHaveLength(0);
    const crossProject = await request("/api/v1/projects/DEMO-PROJECT-0001", auth(pm2));
    expect(crossProject.status).toBe(404);
    const created2 = await request("/api/v1/projects", auth(pm2, { method: "POST", body: JSON.stringify({ name: "PM2 Assigned Project", targetQuantity: 60, settlementUnit: "MT" }) }));
    expect(created2.status).toBe(201);
    expect(created2.body.project.pm_user_id).toBe(pm2Identity.body.user.id);
    expect((await request("/api/v1/projects", auth(pm2))).body.projects).toHaveLength(1);

    // Permission-only guards must also enforce Project scope when context is
    // supplied via query/body, not just route params.
    const ownProjectKpis = await request(`/api/v1/reports/kpis/operational?projectId=${encodeURIComponent(created2.body.project.id)}`, auth(pm2));
    expect(ownProjectKpis.status).toBe(200);
    const crossProjectKpis = await request("/api/v1/reports/kpis/operational?projectId=DEMO-PROJECT-0001", auth(pm2));
    expect(crossProjectKpis.status).toBe(404);
    expect(crossProjectKpis.body.code).toBe("DEMO_PROJECT_NOT_FOUND");
    const crossProjectNotification = await request("/api/v1/notifications", auth(pm2, {
      method: "POST",
      body: JSON.stringify({ title: "Scope guard", projectId: "DEMO-PROJECT-0001" }),
    }));
    expect(crossProjectNotification.status).toBe(404);
    expect(crossProjectNotification.body.code).toBe("DEMO_PROJECT_NOT_FOUND");
  });

  it("backtests project-context isolation across all canonical personas for query and mutation body", async () => {
    resetDemoState();
    const pm2 = await login("pm_secondary");
    const created2 = await request("/api/v1/projects", auth(pm2, {
      method: "POST",
      body: JSON.stringify({ name: "Isolation Matrix Project", targetQuantity: 60, settlementUnit: "MT" }),
    }));
    expect(created2.status).toBe(201);
    const targetProjectId = created2.body.project.id;

    const personas = (await request("/api/v1/demo/users")).body.users;
    expect(personas.length).toBeGreaterThanOrEqual(40);
    for (const persona of personas) {
      const token = await login(persona.personaKey);
      const kpi = await request(`/api/v1/reports/kpis/operational?projectId=${encodeURIComponent(targetProjectId)}`, auth(token));
      const expectedKpiStatus = persona.personaKey === "admin" ? 200 : persona.personaKey === "pm_secondary" ? 200 : persona.personaKey === "platform_admin" ? 403 : 404;
      expect(kpi.status, persona.personaKey + " query Project isolation").toBe(expectedKpiStatus);
      if (kpi.status === 404) expect(kpi.body.code, persona.personaKey + " scope code").toBe("DEMO_PROJECT_NOT_FOUND");

      const notification = await request("/api/v1/notifications", auth(token, {
        method: "POST",
        body: JSON.stringify({ title: "Persona scope matrix", projectId: targetProjectId }),
      }));
      const expectedNotificationStatus = persona.personaKey === "admin" ? 201 : persona.personaKey === "platform_admin" || persona.personaKey === "pm_secondary" ? 403 : 404;
      expect(notification.status, persona.personaKey + " mutation-body Project isolation").toBe(expectedNotificationStatus);
      if (notification.status === 404) expect(notification.body.code, persona.personaKey + " mutation scope code").toBe("DEMO_PROJECT_NOT_FOUND");
    }
  });

  it("backtests PM appointment governance, commercial-basis Project creation, idempotency and handover", async () => {
    const platform=await login("platform_admin");
    const pm2UserId = (await request("/api/v1/demo/users")).body.users.find((u:any) => u.personaKey === "pm_secondary")?.id;
    expect(pm2UserId).toBeTruthy();
    const appointments=await request("/api/v1/admin/pm-appointments",auth(platform));
    expect(appointments.status).toBe(200);
    expect(appointments.body.appointments.filter((a:any)=>a.status==="active")).toHaveLength(2);
    const users=await request("/api/v1/users",auth(platform));
    expect(users.body.users.filter((u:any)=>u.role==="pm")).toHaveLength(2);
    const nonPmAppointment=await request("/api/v1/admin/pm-appointments",auth(platform,{method:"POST",body:JSON.stringify({userId:"DEMO-USER-0003",reason:"Not a PM"})}));
    expect(nonPmAppointment.status).toBe(400);
    expect(nonPmAppointment.body.code).toBe("DEMO_PM_USER_REQUIRED");

    const pm=await login("pm");
    const portfolioBefore=await request("/api/v1/pm/portfolio",auth(pm));
    expect(portfolioBefore.body.projects).toHaveLength(1);
    const buyers=await request("/api/v1/pm/buyers",auth(pm));
    expect(buyers.body.buyers).toHaveLength(1);
    const createBody={name:"Manual Trial Buyer Agreement Cycle",targetQuantity:75,settlementUnit:"MT",buyerId:"DEMO-BUYER-0001",basisType:"buyer_agreement",basisReference:"SIM-AGREEMENT-75",basisDate:"2026-11-30",exportCountryCode:"CN",commercialTerms:{summary:"Synthetic agreement"},idempotencyKey:"SIM-PM-CREATE-KEY-0001"};
    const invalidSettlement=await request("/api/v1/pm/projects",auth(pm,{method:"POST",body:JSON.stringify({...createBody,settlementUnit:"Unknown",idempotencyKey:"SIM-INVALID-UNIT"})}));
    expect(invalidSettlement.status).toBe(400);
    expect(invalidSettlement.body.code).toBe("DEMO_PM_PROJECT_VALIDATION_FAILED");
    const invalidCountry=await request("/api/v1/pm/projects",auth(pm,{method:"POST",body:JSON.stringify({...createBody,exportCountryCode:"CHN",idempotencyKey:"SIM-INVALID-COUNTRY"})}));
    expect(invalidCountry.status).toBe(400);
    const invalidEvidence=await request("/api/v1/pm/projects",auth(pm,{method:"POST",body:JSON.stringify({...createBody,evidenceUrl:"http://example.com/evidence",idempotencyKey:"SIM-INVALID-EVIDENCE"})}));
    expect(invalidEvidence.status).toBe(400);
    const invalidBasisDate=await request("/api/v1/pm/projects",auth(pm,{method:"POST",body:JSON.stringify({...createBody,basisDate:"not-a-date",idempotencyKey:"SIM-INVALID-DATE"})}));
    expect(invalidBasisDate.status).toBe(400);
    const projectCountBeforeTerms=getDemoState().projects.length;
    const programCountBeforeTerms=getDemoState().contractPrograms.length;
    const invalidTermsArray=await request("/api/v1/pm/projects",auth(pm,{method:"POST",body:JSON.stringify({...createBody,commercialTerms:["unexpected"],idempotencyKey:"SIM-INVALID-TERMS-ARRAY"})}));
    expect(invalidTermsArray.status).toBe(400);
    expect(invalidTermsArray.body.code).toBe("DEMO_PM_PROJECT_VALIDATION_FAILED");
    const invalidTermsField=await request("/api/v1/pm/projects",auth(pm,{method:"POST",body:JSON.stringify({...createBody,commercialTerms:{summary:"Valid summary",unauthorizedField:"unexpected"},idempotencyKey:"SIM-INVALID-TERMS-FIELD"})}));
    expect(invalidTermsField.status).toBe(400);
    expect(getDemoState().projects).toHaveLength(projectCountBeforeTerms);
    expect(getDemoState().contractPrograms).toHaveLength(programCountBeforeTerms);
    const invalidCommercialText=await request("/api/v1/pm/projects",auth(pm,{method:"POST",body:JSON.stringify({...createBody,name:{notText:true},basisReference:{notText:true},description:{notText:true},idempotencyKey:"SIM-INVALID-COMMERCIAL-TEXT"})}));
    expect(invalidCommercialText.status).toBe(400);
    expect(invalidCommercialText.body.code).toBe("DEMO_PM_PROJECT_VALIDATION_FAILED");
    const invalidBasisType=await request("/api/v1/pm/projects",auth(pm,{method:"POST",body:JSON.stringify({...createBody,basisType:{notText:true},idempotencyKey:"SIM-INVALID-BASIS-TYPE-OBJECT"})}));
    expect(invalidBasisType.status).toBe(400);
    expect(invalidBasisType.body.code).toBe("DEMO_COMMERCIAL_BASIS_INVALID");
    expect(getDemoState().projects).toHaveLength(projectCountBeforeTerms);
    expect(getDemoState().contractPrograms).toHaveLength(programCountBeforeTerms);
    const createdProject=await request("/api/v1/pm/projects",auth(pm,{method:"POST",body:JSON.stringify(createBody)}));
    expect(createdProject.status).toBe(201);
    expect(createdProject.body.project).toMatchObject({pm_user_id:"DEMO-USER-0004",buyer_id:"DEMO-BUYER-0001",basis_reference:"SIM-AGREEMENT-75",status:"draft"});
    const creationEvents=getDemoState().events.filter((e:any)=>e.event_type==="pm_project_created"&&e.project_id===createdProject.body.project.id);
    expect(creationEvents).toHaveLength(1);
    expect(creationEvents[0]).toMatchObject({buyer_id:"DEMO-BUYER-0001",basis_type:"buyer_agreement",basis_reference:"SIM-AGREEMENT-75",actor_user_id:"DEMO-USER-0004"});
    const replay=await request("/api/v1/pm/projects",auth(pm,{method:"POST",body:JSON.stringify(createBody)}));
    expect(replay.status).toBe(200);
    expect(replay.body.idempotentReplay).toBe(true);
    expect(replay.body.project.id).toBe(createdProject.body.project.id);
    expect(getDemoState().events.filter((e:any)=>e.event_type==="pm_project_created"&&e.project_id===createdProject.body.project.id)).toHaveLength(1);
    const conflictingReplay=await request("/api/v1/pm/projects",auth(pm,{method:"POST",body:JSON.stringify({...createBody,targetQuantity:76})}));
    expect(conflictingReplay.status).toBe(409);
    expect(conflictingReplay.body.code).toBe("DEMO_IDEMPOTENCY_CONFLICT");
    expect((await request("/api/v1/pm/portfolio",auth(pm))).body.projects).toHaveLength(2);

    const contractsBefore=getDemoState().contracts.length;
    const missingExecutedContract=await request("/api/v1/pm/projects",auth(pm,{method:"POST",body:JSON.stringify({...createBody,basisType:"executed_contract",basisReference:"SIM-NOT-EXECUTED",contractReference:"SIM-NOT-EXECUTED",idempotencyKey:"SIM-EXECUTED-CONTRACT-MISSING"})}));
    expect(missingExecutedContract.status).toBe(404);
    expect(missingExecutedContract.body.code).toBe("DEMO_EXECUTED_CONTRACT_NOT_FOUND");
    expect(getDemoState().contracts).toHaveLength(contractsBefore); // no placeholder contract is silently invented
    const invalidBasis=await request("/api/v1/pm/projects",auth(pm,{method:"POST",body:JSON.stringify({...createBody,basisType:"invented_basis",idempotencyKey:"SIM-INVALID-BASIS-TYPE"})}));
    expect(invalidBasis.status).toBe(400);
    expect(invalidBasis.body.code).toBe("DEMO_COMMERCIAL_BASIS_INVALID");

    const validExecutedContract=await request("/api/v1/pm/projects",auth(pm,{method:"POST",body:JSON.stringify({...createBody,basisType:"executed_contract",basisReference:"DEMO-CTR-001",contractReference:"DEMO-CTR-001",idempotencyKey:"SIM-EXECUTED-CONTRACT-VALID"})}));
    expect(validExecutedContract.status).toBe(201);
    expect(validExecutedContract.body.project.contract_id).toBe("DEMO-CONTRACT-0001");

    const pm2=await login("pm_secondary");
    const pm2Portfolio=await request("/api/v1/pm/portfolio",auth(pm2));
    expect(pm2Portfolio.body.projects).toHaveLength(0);
    const secondBody={...createBody,name:"PM Persona 2 Cycle",targetQuantity:25,idempotencyKey:"SIM-PM2-CREATE-KEY-0001"};
    const pm2Created=await request("/api/v1/pm/projects",auth(pm2,{method:"POST",body:JSON.stringify(secondBody)}));
    expect(pm2Created.status).toBe(201);
    const pm2Identity = await request("/api/v1/me", auth(pm2));
    expect(pm2Created.body.project.pm_user_id).toBe(pm2Identity.body.user.id);

    const appointment=appointments.body.appointments.find((a:any)=>a.user_id===pm2Identity.body.user.id);
    expect(appointment.id).toMatch(/^SD-PM-APPOINTMENT-/);
    expect(appointment.id).not.toBe(appointment.user_id);
    const noStatusReason=await request(`/api/v1/admin/pm-appointments/${appointment.id}`,auth(platform,{method:"PATCH",body:JSON.stringify({status:"suspended",reason:"no"})}));
    expect(noStatusReason.status).toBe(400);
    expect(noStatusReason.body.code).toBe("DEMO_REASON_REQUIRED");
    const suspended=await request(`/api/v1/admin/pm-appointments/${appointment.id}`,auth(platform,{method:"PATCH",body:JSON.stringify({status:"suspended",reason:"Synthetic suspension backtest"})}));
    expect(suspended.status, JSON.stringify({appointmentId:appointment.id,body:suspended.body})).toBe(200);
    const appointmentEvent=getDemoState().events.find((e:any)=>e.event_type==="pm_appointment_status_changed"&&e.pm_appointment_id===appointment.id);
    expect(appointmentEvent).toMatchObject({from_status:"active",to_status:"suspended",reason:"Synthetic suspension backtest",actor_user_id:"DEMO-USER-0002"});
    expect((await request("/api/v1/pm/appointment/me",auth(pm2))).body.canCreateProject).toBe(false);
    expect((await request("/api/v1/pm/portfolio",auth(pm2))).status).toBe(403);
    const blockedCreate=await request("/api/v1/pm/projects",auth(pm2,{method:"POST",body:JSON.stringify({...secondBody,idempotencyKey:"SIM-PM2-BLOCKED-KEY"})}));
    expect(blockedCreate.status).toBe(403);
    const reactivated=await request(`/api/v1/admin/pm-appointments/${appointment.id}`,auth(platform,{method:"PATCH",body:JSON.stringify({status:"active",reason:"Synthetic reactivation backtest"})}));
    expect(reactivated.status).toBe(200);
    const revokedForReappointment=await request(`/api/v1/admin/pm-appointments/${appointment.id}`,auth(platform,{method:"PATCH",body:JSON.stringify({status:"revoked",reason:"Synthetic reappointment test"})}));
    expect(revokedForReappointment.status).toBe(200);
    const missingAppointmentReason=await request("/api/v1/admin/pm-appointments",auth(platform,{method:"POST",body:JSON.stringify({userId:pm2UserId})}));
    expect(missingAppointmentReason.status).toBe(400);
    expect(missingAppointmentReason.body.code).toBe("DEMO_REASON_REQUIRED");
    const reappointment=await request("/api/v1/admin/pm-appointments",auth(platform,{method:"POST",body:JSON.stringify({userId:pm2UserId,reason:"Synthetic reappointment approval"})}));
    expect(reappointment.status).toBe(200);
    expect(reappointment.body).toMatchObject({previousStatus:"revoked",status:"active",reason:"Synthetic reappointment approval"});
    const reappointmentEvent=getDemoState().events.find((e:any)=>e.event_type==="pm_appointment_reactivated"&&e.pm_appointment_id===appointment.id);
    expect(reappointmentEvent).toMatchObject({from_status:"revoked",to_status:"active",reason:"Synthetic reappointment approval",actor_user_id:"DEMO-USER-0002"});

    const missingTransferReason=await request(`/api/v1/admin/projects/${createdProject.body.project.id}/pm-transfer`,auth(platform,{method:"POST",body:JSON.stringify({userId:pm2UserId})}));
    expect(missingTransferReason.status).toBe(400);
    expect(missingTransferReason.body.code).toBe("DEMO_REASON_REQUIRED");
    const transfer=await request(`/api/v1/admin/projects/${createdProject.body.project.id}/pm-transfer`,auth(platform,{method:"POST",body:JSON.stringify({userId:pm2UserId,reason:"Synthetic PM handover"})}));
    expect(transfer.status).toBe(200);
    expect(transfer.body.project.pm_user_id).toBe(pm2UserId);
    expect(transfer.body.transfer).toMatchObject({fromUserId:"DEMO-USER-0004",toUserId:pm2UserId,reason:"Synthetic PM handover"});
    const transferEvent=getDemoState().events.find((e:any)=>e.event_type==="project_pm_transferred"&&e.project_id===createdProject.body.project.id);
    expect(transferEvent).toMatchObject({from_user_id:"DEMO-USER-0004",to_user_id:pm2UserId,reason:"Synthetic PM handover",actor_user_id:"DEMO-USER-0002"});
    expect((await request("/api/v1/pm/portfolio",auth(pm))).body.projects).toHaveLength(2); // initial Project plus executed-contract Project remain with PM
    expect((await request(`/api/v1/projects/${createdProject.body.project.id}`,auth(pm))).status).toBe(404); // former PM loses access after handover
    expect((await request("/api/v1/pm/portfolio",auth(pm2))).body.projects).toHaveLength(2);

    const missingDirectAssignmentReason=await request(`/api/v1/admin/projects/${pm2Created.body.project.id}/pm-appointment`,auth(platform,{method:"POST",body:JSON.stringify({userId:"DEMO-USER-0004"})}));
    expect(missingDirectAssignmentReason.status).toBe(400);
    expect(missingDirectAssignmentReason.body.code).toBe("DEMO_REASON_REQUIRED");
    const directAssignment=await request(`/api/v1/admin/projects/${pm2Created.body.project.id}/pm-appointment`,auth(platform,{method:"POST",body:JSON.stringify({userId:"DEMO-USER-0004",reason:"Synthetic PM assignment correction"})}));
    expect(directAssignment.status).toBe(200);
    expect(directAssignment.body.assignment).toMatchObject({fromUserId:pm2UserId,toUserId:"DEMO-USER-0004",reason:"Synthetic PM assignment correction"});
    const assignmentEvent=getDemoState().events.find((e:any)=>e.event_type==="project_pm_assigned"&&e.project_id===pm2Created.body.project.id);
    expect(assignmentEvent).toMatchObject({from_user_id:pm2UserId,to_user_id:"DEMO-USER-0004",reason:"Synthetic PM assignment correction",actor_user_id:"DEMO-USER-0002"});
  });

  it("deactivates Project PM assignment without revoking global PM appointment or membership", async () => {
    const platform=await login("platform_admin");
    const pm=await login("pm");
    const created=await request("/api/v1/projects",auth(pm,{method:"POST",body:JSON.stringify({name:"PM Assignment Deactivation Test",targetQuantity:20,settlementUnit:"MT"})}));
    expect(created.status).toBe(201);
    const projectId=created.body.project.id;
    const pmUserId=created.body.project.pm_user_id;
    const governanceBefore=await request(`/api/v1/admin/projects/${projectId}/pm-governance`,auth(platform));
    expect(governanceBefore.status).toBe(200);
    expect(governanceBefore.body.project.pm_user_id).toBe(pmUserId);
    expect(governanceBefore.body.members.some((m:any)=>m.user_id===pmUserId&&m.role_assignments.some((r:any)=>r.roleCode==="pm"&&r.isActive))).toBe(true);
    const deactivated=await request(`/api/v1/admin/projects/${projectId}/pm-appointment/${pmUserId}/deactivate`,auth(platform,{method:"POST",body:JSON.stringify({reason:"Synthetic Project assignment deactivation"})}));
    expect(deactivated.status).toBe(200);
    expect(deactivated.body).toMatchObject({ok:true,deactivatedAssignments:1,membershipPreserved:true});
    expect(deactivated.body.project.pm_user_id).toBe(null);
    const governanceAfter=await request(`/api/v1/admin/projects/${projectId}/pm-governance`,auth(platform));
    expect(governanceAfter.body.project.pm_user_id).toBe(null);
    expect(governanceAfter.body.roles.find((r:any)=>r.role_code==="pm").is_active).toBe(false);
    expect(governanceAfter.body.members.some((m:any)=>m.user_id===pmUserId)).toBe(true); // membership preserved
    expect((await request("/api/v1/pm/appointment/me",auth(pm))).body.canCreateProject).toBe(true);
    expect((await request(`/api/v1/projects/${projectId}`,auth(pm))).status).toBe(404);
    const noReason=await request(`/api/v1/admin/projects/${projectId}/pm-appointment/${pmUserId}/deactivate`,auth(platform,{method:"POST",body:JSON.stringify({reason:"no"})}));
    expect(noReason.status).toBe(400);
  });

  it("matches frontend read-only role template and permission catalogue contracts", async () => {
    const platform=await login("platform_admin");
    const templates=await request("/api/v1/role-templates",auth(platform));
    expect(templates.status).toBe(200);
    expect(templates.body.readOnly).toBe(true);
    expect(templates.body.templates.length).toBeGreaterThan(0);
    expect(templates.body.templates.some((r:any)=>r.code==="pm")).toBe(true);
    const permissions=await request("/api/v1/permissions",auth(platform));
    expect(permissions.status).toBe(200);
    expect(permissions.body.permissions.some((p:any)=>p.code==="project.view"&&p.is_active===true)).toBe(true);
    const roles=await request("/api/v1/roles",auth(platform));
    expect(roles.body.roles.some((r:any)=>r.code==="pm"&&r.name==="Project Manager"&&r.is_active===true)).toBe(true);
  });

  it("backtests role-scoped work-item inbox, lifecycle, review, and event trace", async () => {
    const pm=await login("pm");
    const demoDirectory = await request("/api/v1/demo/users");
    const documentOfficerId = demoDirectory.body.users.find((u:any) => u.personaKey === "document_officer")?.id;
    expect(documentOfficerId).toBeTruthy();
    const pmInbox=await request("/api/v1/projects/DEMO-PROJECT-0001/work-items",auth(pm));
    expect(pmInbox.status).toBe(200);
    expect(pmInbox.body.scope).toBe("project");
    expect(pmInbox.body.workItems.length).toBeGreaterThanOrEqual(4);
    const create=await request("/api/v1/projects/DEMO-PROJECT-0001/work-items",auth(pm,{method:"POST",body:JSON.stringify({title:"Synthetic document verification task",description:"Validate checklist metadata.",ownerRoleCode:"document_officer",assigneeUserId:documentOfficerId,priority:"high",dueAt:"2026-12-01T16:00:00.000Z"})}));
    expect(create.status,JSON.stringify(create.body)).toBe(201);
    const task=create.body.workItem;
    expect(task).toMatchObject({status:"open",owner_role_code:"document_officer"});
    expect(task.assignee_user_id).toBe(documentOfficerId);
    const documentOfficer=await login("document_officer");
    const assignedInbox=await request("/api/v1/projects/DEMO-PROJECT-0001/work-items",auth(documentOfficer));
    expect(assignedInbox.body.scope).toBe("assigned");
    expect(assignedInbox.body.workItems.some((w:any)=>w.id===task.id)).toBe(true);
    const docNotifications=await request("/api/v1/notifications",auth(documentOfficer));
    const assignmentNotification=docNotifications.body.notifications.find((n:any)=>n.workItemId===task.id);
    expect(assignmentNotification).toBeTruthy();
    expect(assignmentNotification.readAt).toBe(null);
    expect(docNotifications.body.unreadCount).toBeGreaterThan(0);
    const markNotificationRead=await request(`/api/v1/notifications/${assignmentNotification.id}/read`,auth(documentOfficer,{method:"PATCH",body:"{}"}));
    expect(markNotificationRead.body.notification.readAt).toBeTruthy();
    expect((await request("/api/v1/notifications",auth(documentOfficer))).body.notifications.find((n:any)=>n.workItemId===task.id).readAt).toBeTruthy();
    for(const action of ["acknowledge","start","submit"]){
      const result=await request(`/api/v1/projects/DEMO-PROJECT-0001/work-items/${task.id}`,auth(documentOfficer,{method:"PATCH",body:JSON.stringify({action})}));
      expect(result.status,action).toBe(200);
    }
    const submitted=await request(`/api/v1/projects/DEMO-PROJECT-0001/work-items/${task.id}`,auth(pm,{method:"PATCH",body:JSON.stringify({action:"resolve"})}));
    expect(submitted.body.workItem.status).toBe("resolved");
    const pmNotifications=await request("/api/v1/notifications",auth(pm));
    expect(pmNotifications.body.notifications.some((n:any)=>n.work_item_id===task.id&&n.title.includes("review PM"))).toBe(true);
    const closed=await request(`/api/v1/projects/DEMO-PROJECT-0001/work-items/${task.id}`,auth(pm,{method:"PATCH",body:JSON.stringify({action:"close"})}));
    expect(closed.body.workItem.status).toBe("closed");
    const trace=await request(`/api/v1/projects/DEMO-PROJECT-0001/work-items/${task.id}/events`,auth(pm));
    expect(trace.body.events.map((e:any)=>e.event_type)).toEqual(["created","acknowledge","start","submit","resolve","close"]);
    const assignmentTask=await request("/api/v1/projects/DEMO-PROJECT-0001/work-items",auth(pm,{method:"POST",body:JSON.stringify({title:"Synthetic reassignment contract",ownerRoleCode:"pm",assigneeUserId:"DEMO-USER-0004"})}));
    expect(assignmentTask.status).toBe(201);
    const assigned=await request(`/api/v1/projects/DEMO-PROJECT-0001/work-items/${assignmentTask.body.workItem.id}`,auth(pm,{method:"PATCH",body:JSON.stringify({action:"assign",ownerRoleCode:"document_officer",assigneeUserId:documentOfficerId,reason:"Reassign to document owner"})}));
    expect(assigned.status).toBe(200);
    expect(assigned.body.workItem).toMatchObject({owner_role_code:"document_officer",assignee_user_id:documentOfficerId,status:"open"});
    const invalidAssign=await request(`/api/v1/projects/DEMO-PROJECT-0001/work-items/${assignmentTask.body.workItem.id}`,auth(pm,{method:"PATCH",body:JSON.stringify({action:"assign",ownerRoleCode:"document_officer",assigneeUserId:"DEMO-USER-0009",reason:"Wrong role"})}));
    expect(invalidAssign.status).toBe(422);

    const buyer=await login("buyer");
    const buyerInbox=await request("/api/v1/projects/DEMO-PROJECT-0001/work-items",auth(buyer));
    expect(buyerInbox.body.workItems.some((w:any)=>w.id===task.id)).toBe(false);
    const buyerTrace=await request(`/api/v1/projects/DEMO-PROJECT-0001/work-items/${task.id}/events`,auth(buyer));
    expect(buyerTrace.status).toBe(404);
  });

  it("returns canonical roles but fails closed on unsupported role/member administration", async () => {
    const pm=await login("pm");
    const roles=await request("/api/v1/roles",auth(pm));
    expect(roles.status).toBe(200);
    expect(roles.body.roles).toHaveLength(40);
    expect(roles.body.readOnly).toBe(true);
    const projectRoleRead=await request("/api/v1/projects/DEMO-PROJECT-0001/roles",auth(pm));
    expect(projectRoleRead.status).toBe(200);
    expect(Array.isArray(projectRoleRead.body.roles)).toBe(true);
    const projectMembers=await request("/api/v1/projects/DEMO-PROJECT-0001/members",auth(pm));
    expect(projectMembers.status).toBe(200);
    expect(Array.isArray(projectMembers.body.members)).toBe(true);
    const rolePermRead=await request("/api/v1/projects/DEMO-PROJECT-0001/roles/DEMO-ROLE-PM/permissions",auth(pm));
    expect(rolePermRead.status).toBe(200);
    expect(rolePermRead.body.readOnly).toBe(true);
    const adminUsers=await request("/api/v1/users",auth(pm));
    expect(adminUsers.status).toBe(403);
    const trainer=await login("admin");
    const trainerIdentity=await request("/api/v1/me",auth(trainer));
    expect(trainerIdentity.body.user.platformAdmin).toBe(false);
    expect(trainerIdentity.body.user.simulationTrainer).toBe(true);
    expect(trainerIdentity.body.user.projectMemberships[0].roleAssignments[0].roleCode).toBe("project_admin");
    const trainerUsers=await request("/api/v1/users",auth(trainer));
    expect(trainerUsers.status).toBe(403); // Simulation Trainer is not Platform Admin and cannot enumerate users
  });

  it("prevents external Buyer/Supplier portals from exposing unassigned Projects", async () => {
    const pm = await login("pm");
    const second = await request("/api/v1/projects", auth(pm, { method: "POST", body: JSON.stringify({ name: "Internal PM Project", targetQuantity: 30, settlementUnit: "MT" }) }));
    expect(second.status).toBe(201);
    const admin=await login("admin");
    const syntheticDocument=await request("/api/v1/projects/DEMO-PROJECT-0001/documents",auth(admin,{method:"POST",body:JSON.stringify({projectRequirementId:"DEMO-REQ-0001",fileReference:"SIM-INTERNAL-FILE-REF",objectKey:"private/synthetic/internal-key",originalFilename:"buyer-visible-certificate.pdf",mimeType:"application/pdf",sha256Checksum:"synthetic-checksum",notes:"Synthetic metadata visible to external Buyer"})}));
    expect(syntheticDocument.status).toBe(201);
    const documentReviewer=await login("document_officer");
    const documentInReview=await request("/api/v1/documents/"+syntheticDocument.body.document.id,auth(documentReviewer,{method:"PATCH",body:JSON.stringify({status:"in_review"})}));
    expect(documentInReview.status).toBe(200);
    const documentApproved=await request("/api/v1/documents/"+syntheticDocument.body.document.id,auth(documentReviewer,{method:"PATCH",body:JSON.stringify({status:"approved",notes:"Synthetic Buyer demo document approved by independent reviewer"})}));
    expect(documentApproved.status).toBe(200);
    const buyer = await login("buyer");
    const buyerIdentity=await request("/api/v1/me",auth(buyer));
    const targetedBuyerNotification=await request("/api/v1/notifications",auth(admin,{method:"POST",body:JSON.stringify({title:"Synthetic Buyer update",message:"Buyer-visible project notice",targetUserId:buyerIdentity.body.user.id,projectId:"DEMO-PROJECT-0001"})}));
    expect(targetedBuyerNotification.status).toBe(201);
    const buyerNotifications=await request("/api/v1/notifications",auth(buyer));
    const externalNotification=buyerNotifications.body.notifications.find((n:any)=>n.id===targetedBuyerNotification.body.notification.id);
    expect(externalNotification).toMatchObject({title:"Synthetic Buyer update",projectId:"DEMO-PROJECT-0001"});
    for(const internalField of ["created_by","createdBy","target_user_id","recipient","read_by","read_at_by"])expect(externalNotification).not.toHaveProperty(internalField);
    const buyerProjects = await request("/api/v1/projects", auth(buyer));
    expect(buyerProjects.body.projects.map((p:any)=>p.id)).toEqual(["DEMO-PROJECT-0001"]);
    expect(buyerProjects.body.projects[0]).not.toHaveProperty("assigned_user_ids");
    expect(buyerProjects.body.projects[0]).not.toHaveProperty("created_by_user_id");
    const sharedBuyerDocuments=await request("/api/v1/buyer/documents",auth(buyer));
    expect(sharedBuyerDocuments.status).toBe(200);
    expect(sharedBuyerDocuments.body).toMatchObject({identityMapped:true,accessGranted:true,buyerId:"DEMO-BUYER-0001",storage:"disabled-in-demo"});
    expect(sharedBuyerDocuments.body.documents).toHaveLength(1);
    expect(sharedBuyerDocuments.body.documents[0]).toMatchObject({projectId:"DEMO-PROJECT-0001",documentCode:"COO",filename:"buyer-visible-certificate.pdf",status:"approved",canDownload:false});
    for(const internalField of ["object_key","file_reference","notes","uploaded_by","reviewed_by","sha256_checksum"])expect(sharedBuyerDocuments.body.documents[0]).not.toHaveProperty(internalField);
    const buyerPortal = await request("/api/v1/buyer/shipments", auth(buyer));
    expect(buyerPortal.body.identityMapped).toBe(true);
    expect(buyerPortal.body.buyerId).toBe("DEMO-BUYER-0001");
    expect(buyerPortal.body.shipments.map((p:any)=>p.id)).toEqual(["DEMO-PROJECT-0001"]);
    expect(buyerPortal.body.shipments[0]).toMatchObject({exportCountryCode:"CN",settlementUnit:"MT"});
    expect(buyerPortal.body.shipments.map((p:any)=>p.id)).not.toContain(second.body.project.id);
    const buyerProjectList=await request("/api/v1/buyer-projects",auth(buyer));
    expect(buyerProjectList.body.identityMapped).toBe(true);
    expect(buyerProjectList.body.buyerProjects.map((p:any)=>p.id)).toEqual(["DEMO-PROJECT-0001"]);
    expect(buyerProjectList.body.buyerProjects.map((p:any)=>p.id)).not.toContain(second.body.project.id);
    const buyerDocumentList=await request("/api/v1/projects/DEMO-PROJECT-0001/documents",auth(buyer));
    expect(buyerDocumentList.status).toBe(200);
    expect(buyerDocumentList.body.documents[0]).toMatchObject({original_filename:"buyer-visible-certificate.pdf",status:"approved"});
    for(const internalField of ["object_key","file_reference","uploaded_by","reviewed_by"])expect(buyerDocumentList.body.documents[0]).not.toHaveProperty(internalField);
    const buyerRequirements=await request("/api/v1/projects/DEMO-PROJECT-0001/document-requirements",auth(buyer));
    expect(buyerRequirements.body.documentRequirements[0]).not.toHaveProperty("override_reason");
    expect((await request("/api/v1/buyers",auth(buyer))).body.buyers.map((b:any)=>b.id)).toEqual(["DEMO-BUYER-0001"]);
    expect((await request("/api/v1/buyers/DEMO-BUYER-0001",auth(buyer))).status).toBe(200);
    expect((await request("/api/v1/buyers/DEMO-BUYER-9999",auth(buyer))).status).toBe(404);
    const buyerContracts=await request("/api/v1/contracts",auth(buyer));
    expect(buyerContracts.status).toBe(200);
    expect(buyerContracts.body.contracts.map((x:any)=>x.id)).toEqual(["DEMO-CONTRACT-0001"]);
    const buyerProjectDetail=await request("/api/v1/projects/DEMO-PROJECT-0001/detail",auth(buyer));
    expect(buyerProjectDetail.status).toBe(200);
    expect(buyerProjectDetail.body.members).toEqual([]);
    expect(buyerProjectDetail.body.roles).toEqual([]);
    expect(buyerProjectDetail.body.project).not.toHaveProperty("assigned_user_ids");
    expect(buyerProjectDetail.body.project).not.toHaveProperty("created_by_user_id");
    expect((await request(`/api/v1/projects/${second.body.project.id}`, auth(buyer))).status).toBe(404);
    expect((await request(`/api/v1/project-export-document-requirements?projectId=${second.body.project.id}`,auth(buyer))).status).toBe(404);
    expect((await request(`/api/v1/project-export-documents?projectId=${second.body.project.id}`,auth(buyer))).status).toBe(404);
    expect((await request("/api/v1/supplier/shipments",auth(buyer))).status).toBe(403);
    const supplier = await login("supplier");
    expect((await request("/api/v1/projects",auth(supplier))).body.projects.map((p:any)=>p.id)).toEqual(["DEMO-PROJECT-0001"]);
    const supplierProjectDetail=await request(`/api/v1/projects/DEMO-PROJECT-0001/detail`,auth(supplier));
    expect(supplierProjectDetail.status).toBe(200);
    expect(supplierProjectDetail.body.members).toEqual([]);
    expect(supplierProjectDetail.body.roles).toEqual([]);
    expect(supplierProjectDetail.body.project).not.toHaveProperty("assigned_user_ids");
    expect(supplierProjectDetail.body.project).not.toHaveProperty("buyer_name");
    expect((await request(`/api/v1/projects/${second.body.project.id}`,auth(supplier))).status).toBe(404);
    const supplierPortal = await request("/api/v1/supplier/shipments", auth(supplier));
    expect(supplierPortal.body.identityMapped).toBe(true);
    expect(supplierPortal.body.supplierId).toBe("DEMO-SUPPLIER-0001");
    expect(supplierPortal.body.shipments.map((p:any)=>p.id)).toEqual(["DEMO-PROJECT-0001"]);
    expect(supplierPortal.body.shipments[0]).toMatchObject({exportCountryCode:"CN",settlementUnit:"MT"});
    expect(supplierPortal.body.shipments.map((p:any)=>p.id)).not.toContain(second.body.project.id);
    const supplierProjects=await request("/api/v1/supplier-projects",auth(supplier));
    expect(supplierProjects.body.identityMapped).toBe(true);
    expect(supplierProjects.body.supplierProjects.map((p:any)=>p.id)).toEqual(["DEMO-PROJECT-0001"]);
    expect((await request("/api/v1/buyer/shipments",auth(supplier))).status).toBe(403);
  });

  it("provides frontend identity adapters and logout revocation", async () => {
    const pm = await login("pm");
    const appointment = await request("/api/v1/pm/appointment/me", auth(pm));
    expect(appointment.body).toMatchObject({ canCreateProject: true, appointment: { status: "active" } });
    const projectPermissions = await request("/api/v1/projects/DEMO-PROJECT-0001/my-permissions", auth(pm));
    expect(projectPermissions.status).toBe(200);
    expect(projectPermissions.body.permissions).toContain("project.configuration.manage");

    const buyer = await login("buyer");
    const buyerPortal = await request("/api/v1/buyer/shipments", auth(buyer));
    expect(buyerPortal.body.identityMapped).toBe(true);
    const buyerPermissions = await request("/api/v1/projects/DEMO-PROJECT-0001/my-permissions", auth(buyer));
    expect(buyerPermissions.body.permissions).toContain("project.view");
    expect(buyerPermissions.body.permissions).not.toContain("project.configuration.manage");

    const logout = await request("/api/v1/demo/logout", auth(buyer, { method: "POST", body: "{}" }));
    expect(logout.status).toBe(200);
    const revoked = await request("/api/v1/projects", auth(buyer));
    expect(revoked.status).toBe(401);

    // The PM session is still active, so the shared simulation is preserved.
    expect(getDemoState().projects).toHaveLength(1);
    getDemoState().events.push({ id: "TEST-LOGOUT-RESET", event_type: "test_activity" });
    const finalLogout = await request("/api/v1/demo/logout", auth(pm, { method: "POST", body: "{}" }));
    expect(finalLogout.status).toBe(200);
    expect(finalLogout.body).toMatchObject({ loggedOut: true, reset: true });
    expect(getDemoState().events.some((event:any) => event.id === "TEST-LOGOUT-RESET")).toBe(false);
    const pmRevoked = await request("/api/v1/projects", auth(pm));
    expect(pmRevoked.status).toBe(401);
  });

  it("completes an authenticated project creation and activation workflow", async () => {
    const token = await login("pm");
    const me = await request("/api/v1/me", auth(token));
    expect(me.status).toBe(200);
    expect(me.body.user).toMatchObject({ role: "pm", demo: true, accountStatus: "active" });
    const invalidSkeletonQuantity=await request("/api/v1/projects",auth(token,{method:"POST",body:JSON.stringify({name:"Invalid skeleton",targetQuantity:0,settlementUnit:"MT"})}));
    expect(invalidSkeletonQuantity.status).toBe(400);
    expect(invalidSkeletonQuantity.body.code).toBe("DEMO_PROJECT_CREATE_INVALID");
    const invalidSkeletonName=await request("/api/v1/projects",auth(token,{method:"POST",body:JSON.stringify({name:{notText:true},targetQuantity:10,settlementUnit:"MT"})}));
    expect(invalidSkeletonName.status).toBe(400);
    expect(invalidSkeletonName.body.code).toBe("DEMO_PROJECT_CREATE_INVALID");
    const forbiddenSkeletonLifecycle=await request("/api/v1/projects",auth(token,{method:"POST",body:JSON.stringify({name:"Invalid lifecycle skeleton",targetQuantity:10,settlementUnit:"MT",status:"active"})}));
    expect(forbiddenSkeletonLifecycle.status).toBe(400);
    expect(forbiddenSkeletonLifecycle.body.code).toBe("DEMO_PROJECT_CREATE_FIELDS_INVALID");
    const created = await request("/api/v1/projects", auth(token, { method: "POST", body: JSON.stringify({ name: "SIM Integration Project", targetQuantity: 120, settlementUnit: "MT", exportCountryCode: "ID" }) }));
    expect(created.status).toBe(201);
    expect(created.body.project).toMatchObject({ name: "SIM Integration Project", target_quantity: 120, status: "draft" });
    const immutableFields=await request(`/api/v1/projects/${created.body.project.id}`,auth(token,{method:"PATCH",body:JSON.stringify({buyer_id:"DEMO-BUYER-0001",pm_user_id:"DEMO-USER-0041",assigned_user_ids:["DEMO-USER-0041"],contract_program_id:"DEMO-PROGRAM-0001",status:"archived"})}));
    expect(immutableFields.status).toBe(400);
    expect(immutableFields.body.code).toBe("DEMO_PROJECT_PATCH_FIELDS_INVALID");
    expect(immutableFields.body.fields).toContain("pm_user_id");
    const invalidUnit=await request(`/api/v1/projects/${created.body.project.id}`,auth(token,{method:"PATCH",body:JSON.stringify({settlementUnit:"shipment"})}));
    expect(invalidUnit.status).toBe(400);
    expect(invalidUnit.body.code).toBe("DEMO_PROJECT_PATCH_INVALID");
    const invalidDescription=await request(`/api/v1/projects/${created.body.project.id}`,auth(token,{method:"PATCH",body:JSON.stringify({description:{unexpected:"object"}})}));
    expect(invalidDescription.status).toBe(400);
    expect(invalidDescription.body.code).toBe("DEMO_PROJECT_PATCH_INVALID");
    const oversizedDescription=await request(`/api/v1/projects/${created.body.project.id}`,auth(token,{method:"PATCH",body:JSON.stringify({description:"x".repeat(2001)})}));
    expect(oversizedDescription.status).toBe(400);
    const normalizedUnit=await request(`/api/v1/projects/${created.body.project.id}`,auth(token,{method:"PATCH",body:JSON.stringify({settlementUnit:"ton"})}));
    expect(normalizedUnit.status).toBe(200);
    expect(normalizedUnit.body.project.settlement_unit).toBe("Ton");
    const safePatch=await request(`/api/v1/projects/${created.body.project.id}`,auth(token,{method:"PATCH",body:JSON.stringify({name:"SIM Integration Project Updated",targetQuantity:125,exportCountryCode:"ID"})}));
    expect(safePatch.status).toBe(200);
    expect(safePatch.body.project).toMatchObject({name:"SIM Integration Project Updated",target_quantity:125,export_country_code:"ID"});
    const projectUpdatedEvent=getDemoState().events.find((e:any)=>e.event_type==="project_updated"&&e.project_id===created.body.project.id);
    expect(projectUpdatedEvent).toMatchObject({actor_user_id:"DEMO-USER-0004"});
    expect(projectUpdatedEvent.changed_fields).toEqual(expect.arrayContaining(["name","target_quantity"]));
    expect(projectUpdatedEvent.changed_fields).not.toContain("export_country_code"); // unchanged value is not logged as a change
    const eventCountBeforeNoop=getDemoState().events.filter((e:any)=>e.event_type==="project_updated"&&e.project_id===created.body.project.id).length;
    const noopPatch=await request(`/api/v1/projects/${created.body.project.id}`,auth(token,{method:"PATCH",body:JSON.stringify({name:"SIM Integration Project Updated",targetQuantity:125,exportCountryCode:"ID"})}));
    expect(noopPatch.status).toBe(200);
    expect(noopPatch.body.noChanges).toBe(true);
    expect(getDemoState().events.filter((e:any)=>e.event_type==="project_updated"&&e.project_id===created.body.project.id)).toHaveLength(eventCountBeforeNoop);
    const activated = await request(`/api/v1/projects/${created.body.project.id}/activate`, auth(token, { method: "POST", body: "{}" }));
    expect(activated.status).toBe(200);
    expect(activated.body.project.status).toBe("active");
    const activationEvent=getDemoState().events.find((e:any)=>e.event_type==="project_status_changed"&&e.project_id===created.body.project.id&&e.action==="activate");
    expect(activationEvent).toMatchObject({from_status:"draft",to_status:"active",actor_user_id:"DEMO-USER-0004"});
    const portfolio = await request("/api/v1/reports/portfolio", auth(token));
    expect(portfolio.status).toBe(200);
    expect(portfolio.body).toMatchObject({ activeProjects: 2, contractVolume: 375, demo: true });
    const deactivated=await request(`/api/v1/projects/${created.body.project.id}/deactivate`,auth(token,{method:"POST",body:"{}"}));
    expect(deactivated.status).toBe(200);
    const deactivationEvent=getDemoState().events.find((e:any)=>e.event_type==="project_status_changed"&&e.project_id===created.body.project.id&&e.action==="deactivate");
    expect(deactivationEvent).toMatchObject({from_status:"active",to_status:"inactive",actor_user_id:"DEMO-USER-0004"});
    const reactivated=await request(`/api/v1/projects/${created.body.project.id}/activate`,auth(token,{method:"POST",body:"{}"}));
    expect(reactivated.status).toBe(200);
    const archive=await request(`/api/v1/projects/${created.body.project.id}/archive`,auth(token,{method:"POST",body:"{}"}));
    expect(archive.status).toBe(200);
    const archiveEvent=getDemoState().events.find((e:any)=>e.event_type==="project_status_changed"&&e.project_id===created.body.project.id&&e.action==="archive");
    expect(archiveEvent).toMatchObject({from_status:"active",to_status:"archived",actor_user_id:"DEMO-USER-0004"});
  });

  it("links document metadata to a project requirement and keeps file storage disabled", async () => {
    const token = await login("document_officer");
    const identity = await request("/api/v1/me", auth(token));
    const projects = await request("/api/v1/projects", auth(token));
    const project = projects.body.projects[0];
    const reqs = await request(`/api/v1/projects/${project.id}/document-requirements`, auth(token));
    const requirement = reqs.body.documentRequirements[0];
    const invalid = await request(`/api/v1/projects/${project.id}/documents`, auth(token, { method: "POST", body: JSON.stringify({ projectRequirementId: "SIM-INVALID-REQ", originalFilename: "bad.pdf" }) }));
    expect(invalid.status).toBe(404);
    const uploaded = await request(`/api/v1/projects/${project.id}/documents`, auth(token, { method: "POST", body: JSON.stringify({ projectRequirementId: requirement.id, fileReference: "SIM-FILE-001", originalFilename: "synthetic-coo.pdf", mimeType: "application/pdf", notes: "Synthetic metadata only" }) }));
    expect(uploaded.status).toBe(201);
    expect(uploaded.body.document).toMatchObject({ project_id: project.id, project_requirement_id: requirement.id, document_code: requirement.document_code, status: "uploaded" });
    const list = await request(`/api/v1/projects/${project.id}/documents`, auth(token));
    expect(list.body.documents).toHaveLength(1);
    expect(list.body.documents[0].id).toBe(uploaded.body.document.id);
    const invalidTransition = await request(`/api/v1/documents/${uploaded.body.document.id}`, auth(token, { method: "PATCH", body: JSON.stringify({ status: "approved" }) }));
    expect(invalidTransition.status).toBe(409);
    expect(invalidTransition.body.code).toBe("DEMO_DOCUMENT_TRANSITION_INVALID");
    const toReview = await request(`/api/v1/documents/${uploaded.body.document.id}`, auth(token, { method: "PATCH", body: JSON.stringify({ status: "in_review" }) }));
    expect(toReview.status).toBe(200);
    expect(toReview.body.document.status).toBe("in_review");
    const rejectedNoNote = await request(`/api/v1/documents/${uploaded.body.document.id}`, auth(token, { method: "PATCH", body: JSON.stringify({ status: "rejected" }) }));
    expect(rejectedNoNote.status).toBe(400);
    expect(rejectedNoNote.body.code).toBe("DEMO_REJECTION_NOTE_REQUIRED");
    const rejected = await request(`/api/v1/documents/${uploaded.body.document.id}`, auth(token, { method: "PATCH", body: JSON.stringify({ status: "rejected", notes: "Synthetic rejection reason" }) }));
    expect(rejected.status).toBe(200);
    expect(rejected.body.document).toMatchObject({ status: "rejected", reviewed_by: identity.body.user.id, notes: "Synthetic rejection reason" });
    expect(rejected.body.document.reviewed_at).toBeTruthy();
    const storage = await request("/api/v1/storage/status", auth(token));
    expect(storage.body.available).toBe(false);
    const uploadEndpoint = await request("/api/v1/storage/presigned-upload", auth(token, { method: "POST", body: "{}" }));
    expect(uploadEndpoint.status).toBe(501);
    expect(uploadEndpoint.body.code).toBe("DEMO_NOT_AVAILABLE");
  });

  it("denies viewer project configuration and admin reset actions", async () => {
    const viewer = await login("viewer");
    const created = await request("/api/v1/projects", auth(viewer, { method: "POST", body: JSON.stringify({ name: "Viewer forbidden project" }) }));
    expect(created.status).toBe(403);
    expect(created.body.code).toBe("DEMO_PM_APPOINTMENT_REQUIRED");
    const reset = await request("/api/v1/demo/reset", auth(viewer, { method: "POST", body: "{}" }));
    expect(reset.status).toBe(403);
    expect(reset.body.code).toBe("DEMO_ADMIN_REQUIRED");
    const documentRead = await request("/api/v1/projects/DEMO-PROJECT-0001/documents", auth(viewer));
    expect(documentRead.status).toBe(200);
    expect(documentRead.body.documents).toEqual([]);
    const documentReview = await request("/api/v1/documents/DEMO-DOC-0001", auth(viewer, { method: "PATCH", body: JSON.stringify({ status: "approved" }) }));
    expect(documentReview.status).toBe(403);
    expect(documentReview.body.code).toBe("DEMO_PERMISSION_REQUIRED");
    const admin = await login("admin");
    const resetOk = await request("/api/v1/demo/reset", auth(admin, { method: "POST", body: "{}" }));
    expect(resetOk.status).toBe(200);
    expect(resetOk.body.reset).toBe(true);
    const postResetAdmin = await login("admin");
    const projects = await request("/api/v1/projects", auth(postResetAdmin));
    expect(projects.body.projects).toHaveLength(1);
    expect(projects.body.projects[0].id).toBe("DEMO-PROJECT-0001");
  });

  it("backtests trainer-started training progress with role-specific evidence preconditions", async () => {
    resetDemoState();
    const admin=await login("admin");
    const scenarios=await request("/api/v1/demo/training/scenarios",auth(admin));
    expect(scenarios.status).toBe(200);
    expect(scenarios.body.scenarios.map((x:any)=>x.id)).toEqual(["export-readiness","document-exception-recovery","canonical-role-task-handoff","external-portal-scope"]);
    const runStart=await request("/api/v1/demo/training/runs",auth(admin,{method:"POST",body:JSON.stringify({scenarioId:"export-readiness",projectId:"DEMO-PROJECT-0001"})}));
    expect(runStart.status).toBe(201);
    const runId=runStart.body.run.id;

    const pm=await login("pm");
    const nonTrainerStart=await request("/api/v1/demo/training/runs",auth(pm,{method:"POST",body:JSON.stringify({scenarioId:"export-readiness",projectId:"DEMO-PROJECT-0001"})}));
    expect(nonTrainerStart.status).toBe(403);
    expect(nonTrainerStart.body.code).toBe("DEMO_TRAINER_REQUIRED");
    const pm2=await login("pm_secondary");
    const pm2TrainingRuns=await request("/api/v1/demo/training/runs",auth(pm2));
    expect(pm2TrainingRuns.body.runs).toHaveLength(0);
    const pm2Project=await request("/api/v1/projects",auth(pm2,{method:"POST",body:JSON.stringify({name:"PM Secondary Training Project",targetQuantity:15,settlementUnit:"MT"})}));
    expect(pm2Project.status).toBe(201);
    const pm2Run=await request("/api/v1/demo/training/runs",auth(admin,{method:"POST",body:JSON.stringify({scenarioId:"export-readiness",projectId:pm2Project.body.project.id})}));
    expect(pm2Run.status).toBe(201);
    const pm2Step=await request(`/api/v1/demo/training/runs/${pm2Run.body.run.id}/steps/pm-appointment/complete`,auth(pm2,{method:"POST",body:JSON.stringify({result:"pass"})}));
    expect(pm2Step.status).toBe(200);
    expect(pm2Step.body.stepResult.role_code).toBe("pm");
    const pmStep=await request(`/api/v1/demo/training/runs/${runId}/steps/pm-appointment/complete`,auth(pm,{method:"POST",body:JSON.stringify({result:"pass"})}));
    expect(pmStep.status).toBe(200);
    const taskStep=await request(`/api/v1/demo/training/runs/${runId}/steps/work-item-assigned/complete`,auth(pm,{method:"POST",body:JSON.stringify({result:"pass"})}));
    expect(taskStep.status).toBe(200);

    const documentOfficer=await login("document_officer");
    const earlyMetadata=await request(`/api/v1/demo/training/runs/${runId}/steps/document-metadata/complete`,auth(documentOfficer,{method:"POST",body:JSON.stringify({result:"pass"})}));
    expect(earlyMetadata.status).toBe(409);
    expect(earlyMetadata.body.code).toBe("DEMO_TRAINING_STEP_NOT_READY");
    const upload=await request("/api/v1/projects/DEMO-PROJECT-0001/documents",auth(documentOfficer,{method:"POST",body:JSON.stringify({projectRequirementId:"DEMO-REQ-0001",fileReference:"SIM-TRAINING-001",originalFilename:"training-document.pdf"})}));
    expect(upload.status).toBe(201);
    const metadataStep=await request(`/api/v1/demo/training/runs/${runId}/steps/document-metadata/complete`,auth(documentOfficer,{method:"POST",body:JSON.stringify({result:"pass",note:"Synthetic metadata captured"})}));
    expect(metadataStep.status).toBe(200);
    const inReview=await request(`/api/v1/documents/${upload.body.document.id}`,auth(documentOfficer,{method:"PATCH",body:JSON.stringify({status:"in_review"})}));
    expect(inReview.status).toBe(200);
    const approved=await request(`/api/v1/documents/${upload.body.document.id}`,auth(documentOfficer,{method:"PATCH",body:JSON.stringify({status:"approved",notes:"Synthetic review accepted"})}));
    expect(approved.status).toBe(200);
    const reviewStep=await request(`/api/v1/demo/training/runs/${runId}/steps/document-reviewed/complete`,auth(documentOfficer,{method:"POST",body:JSON.stringify({result:"pass",note:"Synthetic independent review completed"})}));
    expect(reviewStep.status).toBe(200);
    expect(reviewStep.body.run.status).toBe("completed");
    const pmRuns=await request("/api/v1/demo/training/runs",auth(pm));
    expect(pmRuns.body.runs.some((x:any)=>x.id===runId&&x.status==="completed")).toBe(true);
    const wrongRole=await request(`/api/v1/demo/training/runs/${runId}/steps/document-reviewed/complete`,auth(pm,{method:"POST",body:JSON.stringify({result:"pass"})}));
    expect(wrongRole.status).toBe(403);
    expect(wrongRole.body.code).toBe("DEMO_TRAINING_ROLE_REQUIRED");

    const exceptionRunStart=await request("/api/v1/demo/training/runs",auth(admin,{method:"POST",body:JSON.stringify({scenarioId:"document-exception-recovery",projectId:"DEMO-PROJECT-0001"})}));
    expect(exceptionRunStart.status).toBe(201);
    const exceptionRunId=exceptionRunStart.body.run.id;
    const exceptionUpload=await request("/api/v1/projects/DEMO-PROJECT-0001/documents",auth(documentOfficer,{method:"POST",body:JSON.stringify({projectRequirementId:"DEMO-REQ-0001",fileReference:"SIM-TRAINING-EXCEPTION-001",originalFilename:"exception-document.pdf"})}));
    expect(exceptionUpload.status).toBe(201);
    const missingFailureNote=await request(`/api/v1/demo/training/runs/${exceptionRunId}/steps/document-exception/complete`,auth(documentOfficer,{method:"POST",body:JSON.stringify({result:"fail"})}));
    expect(missingFailureNote.status).toBe(400);
    expect(missingFailureNote.body.code).toBe("DEMO_TRAINING_NOTE_REQUIRED");
    const exceptionInReview=await request(`/api/v1/documents/${exceptionUpload.body.document.id}`,auth(documentOfficer,{method:"PATCH",body:JSON.stringify({status:"in_review"})}));
    expect(exceptionInReview.status).toBe(200);
    const needsCorrection=await request(`/api/v1/documents/${exceptionUpload.body.document.id}`,auth(documentOfficer,{method:"PATCH",body:JSON.stringify({status:"needs_correction",notes:"Synthetic exception requires correction"})}));
    expect(needsCorrection.status).toBe(200);
    const exceptionStep=await request(`/api/v1/demo/training/runs/${exceptionRunId}/steps/document-exception/complete`,auth(documentOfficer,{method:"POST",body:JSON.stringify({result:"pass",note:"Exception evidence recorded"})}));
    expect(exceptionStep.status).toBe(200);
    const resubmitted=await request(`/api/v1/documents/${exceptionUpload.body.document.id}`,auth(documentOfficer,{method:"PATCH",body:JSON.stringify({status:"in_review",notes:"Synthetic corrected evidence resubmitted"})}));
    expect(resubmitted.status).toBe(200);
    const resubmittedStep=await request(`/api/v1/demo/training/runs/${exceptionRunId}/steps/document-resubmitted/complete`,auth(documentOfficer,{method:"POST",body:JSON.stringify({result:"pass"})}));
    expect(resubmittedStep.status).toBe(200);
    const exceptionApproved=await request(`/api/v1/documents/${exceptionUpload.body.document.id}`,auth(documentOfficer,{method:"PATCH",body:JSON.stringify({status:"approved",notes:"Synthetic corrected evidence approved"})}));
    expect(exceptionApproved.status).toBe(200);
    const finalStep=await request(`/api/v1/demo/training/runs/${exceptionRunId}/steps/document-final-review/complete`,auth(documentOfficer,{method:"POST",body:JSON.stringify({result:"pass"})}));
    expect(finalStep.status).toBe(200);
    expect(finalStep.body.run.status).toBe("completed");
    const resetTraining=await request("/api/v1/demo/reset",auth(admin,{method:"POST",body:"{}"}));
    expect(resetTraining.status).toBe(200);
    const freshAdmin=await login("admin");
    const trainingAfterReset=await request("/api/v1/demo/training/runs",auth(freshAdmin));
    expect(trainingAfterReset.body.runs).toHaveLength(0);
  });

  it("backtests canonical-role task training with assigned-user enforcement and PM handoff", async () => {
    resetDemoState();
    const trainer=await login("admin");
    const catalog=await request("/api/v1/demo/training/scenarios",auth(trainer));
    const scenario=catalog.body.scenarios.find((x:any)=>x.id==="canonical-role-task-handoff");
    const projectRoles=CANONICAL_ROLE_TEMPLATES.filter((x:any)=>x.scope==="project"&&x.classification==="internal");
    expect(scenario.steps).toHaveLength(projectRoles.length);
    expect(scenario.steps.map((x:any)=>x.roleCodes[0])).toEqual(projectRoles.map((x:any)=>x.code));
    for(const role of projectRoles){
      const persona=getDemoState().users[role.code];
      expect(persona,role.code).toBeTruthy();
      expect(getDemoState().workItems.some((x:any)=>x.project_id==="DEMO-PROJECT-0001"&&x.owner_role_code===role.code&&x.assignee_user_id===persona.id),role.code).toBe(true);
    }
    const start=await request("/api/v1/demo/training/runs",auth(trainer,{method:"POST",body:JSON.stringify({scenarioId:scenario.id,projectId:"DEMO-PROJECT-0001"})}));
    expect(start.status).toBe(201);
    const runId=start.body.run.id;
    const qc=await login("qc_officer");
    const inbox=await request("/api/v1/projects/DEMO-PROJECT-0001/work-items",auth(qc));
    expect(inbox.status).toBe(200);
    const qcPersona=getDemoState().users.qc_officer;
    const task=inbox.body.workItems.find((x:any)=>x.owner_role_code==="qc_officer"&&x.assignee_user_id===qcPersona.id);
    expect(task).toBeTruthy();
    expect(task.status).toBe("open");
    const early=await request(`/api/v1/demo/training/runs/${runId}/steps/role-task-qc_officer/complete`,auth(qc,{method:"POST",body:JSON.stringify({result:"pass"})}));
    expect(early.status).toBe(409);
    expect(early.body.code).toBe("DEMO_TRAINING_STEP_NOT_READY");
    const wrongActor=await request(`/api/v1/projects/DEMO-PROJECT-0001/work-items/${task.id}`,auth(trainer,{method:"PATCH",body:JSON.stringify({action:"acknowledge"})}));
    expect(wrongActor.status).toBe(403);
    const acknowledge=await request(`/api/v1/projects/DEMO-PROJECT-0001/work-items/${task.id}`,auth(qc,{method:"PATCH",body:JSON.stringify({action:"acknowledge"})}));
    expect(acknowledge.status).toBe(200);
    const startTask=await request(`/api/v1/projects/DEMO-PROJECT-0001/work-items/${task.id}`,auth(qc,{method:"PATCH",body:JSON.stringify({action:"start"})}));
    expect(startTask.status).toBe(200);
    const submit=await request(`/api/v1/projects/DEMO-PROJECT-0001/work-items/${task.id}`,auth(qc,{method:"PATCH",body:JSON.stringify({action:"submit"})}));
    expect(submit.status).toBe(200);
    const trainingPass=await request(`/api/v1/demo/training/runs/${runId}/steps/role-task-qc_officer/complete`,auth(qc,{method:"POST",body:JSON.stringify({result:"pass",note:"Assigned synthetic QC task submitted"})}));
    expect(trainingPass.status).toBe(200);
    expect(trainingPass.body.stepResult.role_code).toBe("qc_officer");
    const pm=await login("pm");
    const resolve=await request(`/api/v1/projects/DEMO-PROJECT-0001/work-items/${task.id}`,auth(pm,{method:"PATCH",body:JSON.stringify({action:"resolve"})}));
    expect(resolve.status).toBe(200);
    expect(resolve.body.workItem.status).toBe("resolved");
    const close=await request(`/api/v1/projects/DEMO-PROJECT-0001/work-items/${task.id}`,auth(pm,{method:"PATCH",body:JSON.stringify({action:"close"})}));
    expect(close.status).toBe(200);
    expect(close.body.workItem.status).toBe("closed");
    expect(getDemoState().workItemEvents.some((x:any)=>x.work_item_id===task.id&&x.event_type==="submit")).toBe(true);
    expect(getDemoState().workItemEvents.some((x:any)=>x.work_item_id===task.id&&x.event_type==="resolve")).toBe(true);
  });

  it("backtests read-only external portal scope for Buyer, Supplier, and Funder without task assignments", async () => {
    resetDemoState();
    const trainer=await login("admin");
    const start=await request("/api/v1/demo/training/runs",auth(trainer,{method:"POST",body:JSON.stringify({scenarioId:"external-portal-scope",projectId:"DEMO-PROJECT-0001"})}));
    expect(start.status).toBe(201);
    const runId=start.body.run.id;
    for(const role of ["buyer","supplier","funder"]){
      const persona=await login(role);
      const pass=await request(`/api/v1/demo/training/runs/${runId}/steps/portal-${role}-scope/complete`,auth(persona,{method:"POST",body:JSON.stringify({result:"pass",note:"Synthetic partner-scope verified"})}));
      expect(pass.status,role).toBe(200);
      expect(pass.body.stepResult.role_code).toBe(role);
      expect(getDemoState().workItems.some((x:any)=>x.owner_role_code===role&&x.assignee_user_id===getDemoState().users[role]?.id&&x.training_seed===true)).toBe(false);
    }
    expect(getDemoState().trainingRuns.find((x:any)=>x.id===runId).status).toBe("completed");
  });

  it("returns honest unavailable states for integrations rather than fake readiness", async () => {
    const token = await login("pm");
    const compliance = await request("/api/v1/compliance-check", auth(token, { method: "POST", body: JSON.stringify({}) }));
    expect(compliance.status).toBe(200);
    expect(compliance.body.complianceResult).toMatchObject({ compliant: null, status: "requires_human_review" });
    const regulatory = await request("/api/v1/regulatory-knowledge", auth(token));
    expect(regulatory.status).toBe(200);
    expect(regulatory.body.regulatoryKnowledge).toEqual([]); // No unverified synthetic source is presented as authoritative
    const cashier = await login("cashier");
    const finance = await request("/api/v1/payment-instructions", auth(cashier));
    expect(finance.body.paymentInstructions).toEqual([]);
    const payment = await request("/api/v1/payment-instructions", auth(cashier, { method: "POST", body: JSON.stringify({ amount: 1 }) }));
    expect(payment.status).toBe(503);
    expect(payment.body.code).toBe("PAYMENT_UNAVAILABLE");
  });

  it("enforces default-deny commercial/reporting writes and export-document reads", async () => {
    resetDemoState();
    const buyer = await login("buyer");
    const buyerCreate = await request("/api/v1/buyers", auth(buyer, { method: "POST", body: JSON.stringify({ name: "Unauthorized Buyer" }) }));
    expect(buyerCreate.status).toBe(403);
    const buyerContract = await request("/api/v1/contracts", auth(buyer, { method: "POST", body: JSON.stringify({ name: "Unauthorized Contract" }) }));
    expect(buyerContract.status).toBe(403);
    const buyerReport = await request("/api/v1/reports/generate", auth(buyer, { method: "POST", body: JSON.stringify({}) }));
    expect(buyerReport.status).toBe(403);

    const viewer = await login("viewer");
    const requirements = await request("/api/v1/project-export-document-requirements", auth(viewer));
    expect(requirements.status).toBe(200);
    const documents = await request("/api/v1/project-export-documents", auth(viewer));
    expect(documents.status).toBe(200);
    const compliance = await request("/api/v1/compliance-check", auth(viewer, { method: "POST", body: "{}" }));
    expect(compliance.status).toBe(200);
    expect(compliance.body.complianceResult.status).toBe("requires_human_review");
    const viewerNotifications = await request("/api/v1/notifications", auth(viewer));
    const seededNotification = viewerNotifications.body.notifications[0];
    const markViewerRead = await request(`/api/v1/notifications/${seededNotification.id}/read`, auth(viewer, { method: "PATCH", body: "{}" }));
    expect(markViewerRead.status).toBe(200);
    const adminBeforeRead = await login("admin");
    const adminNotifications = await request("/api/v1/notifications", auth(adminBeforeRead));
    expect(adminNotifications.body.notifications[0].is_read).toBe(false);
    const fakeRevoke = await request("/api/v1/auth/revoke-session", auth(adminBeforeRead, { method: "POST", body: JSON.stringify({sessionToken:"unknown-synthetic-token"}) }));
    expect(fakeRevoke.status).toBe(403);
    expect(fakeRevoke.body.code).toBe("DEMO_PLATFORM_ADMIN_REQUIRED");

    const pm = await login("pm");
    const pmProjects=(await request("/api/v1/projects",auth(pm))).body.projects;
    const pmProjectId=pmProjects[0].id;
    const program = await request("/api/v1/contract-programs", auth(pm, { method: "POST", body: JSON.stringify({ projectId:pmProjectId,name: "PM-owned simulated program", settlementUnit: "MT", targetQuantity: 50, cadence: "monthly" }) }));
    expect(program.status).toBe(201);
    expect(program.body.contractProgram.project_id).toBe(pmProjectId);
    const programCreatedEvent=getDemoState().events.find((e:any)=>e.event_type==="contract_program_created"&&e.contract_program_id===program.body.contractProgram.id);
    expect(programCreatedEvent).toMatchObject({project_id:pmProjectId,actor_user_id:"DEMO-USER-0004"});
    const invalidBuyerProgram=await request("/api/v1/contract-programs",auth(pm,{method:"POST",body:JSON.stringify({projectId:pmProjectId,name:"Invalid buyer program",targetQuantity:10,buyerId:"DEMO-BUYER-9999"})}));
    expect(invalidBuyerProgram.status).toBe(404);
    expect(invalidBuyerProgram.body.code).toBe("DEMO_BUYER_NOT_FOUND");
    const invalidContractProgram=await request("/api/v1/contract-programs",auth(pm,{method:"POST",body:JSON.stringify({projectId:pmProjectId,name:"Invalid contract program",targetQuantity:10,buyerId:"DEMO-BUYER-0001",contractId:"DEMO-CONTRACT-9999"})}));
    expect(invalidContractProgram.status).toBe(404);
    expect(invalidContractProgram.body.code).toBe("DEMO_CONTRACT_NOT_FOUND_OR_MISMATCHED");
    const invalidUnitProgram=await request("/api/v1/contract-programs",auth(pm,{method:"POST",body:JSON.stringify({projectId:pmProjectId,name:"Invalid unit program",targetQuantity:10,settlementUnit:"BAD"})}));
    expect(invalidUnitProgram.status).toBe(400);
    expect(invalidUnitProgram.body.code).toBe("DEMO_CONTRACT_PROGRAM_INVALID");
    const forbiddenProgramPatch=await request(`/api/v1/contract-programs/${program.body.contractProgram.id}`,auth(pm,{method:"PATCH",body:JSON.stringify({projectId:pmProjectId,buyerId:"DEMO-BUYER-9999",contractId:"DEMO-CONTRACT-9999"})}));
    expect(forbiddenProgramPatch.status).toBe(400);
    expect(forbiddenProgramPatch.body.code).toBe("DEMO_CONTRACT_PROGRAM_PATCH_FIELDS_INVALID");
    const beforeInvalidProgramPatch={name:program.body.contractProgram.name,target_quantity:program.body.contractProgram.target_quantity};
    const invalidProgramPatch=await request(`/api/v1/contract-programs/${program.body.contractProgram.id}`,auth(pm,{method:"PATCH",body:JSON.stringify({projectId:pmProjectId,name:"Must not partially mutate",targetQuantity:0})}));
    expect(invalidProgramPatch.status).toBe(400);
    expect(invalidProgramPatch.body.code).toBe("DEMO_CONTRACT_PROGRAM_INVALID");
    expect(getDemoState().contractPrograms.find((x:any)=>x.id===program.body.contractProgram.id)).toMatchObject(beforeInvalidProgramPatch);
    const validProgramPatch=await request(`/api/v1/contract-programs/${program.body.contractProgram.id}`,auth(pm,{method:"PATCH",body:JSON.stringify({projectId:pmProjectId,targetQuantity:55,settlementUnit:"MT"})}));
    expect(validProgramPatch.status).toBe(200);
    expect(validProgramPatch.body.contractProgram).toMatchObject({target_quantity:55,settlement_unit:"MT"});
    const programUpdatedEvent=getDemoState().events.find((e:any)=>e.event_type==="contract_program_updated"&&e.contract_program_id===program.body.contractProgram.id);
    expect(programUpdatedEvent.changed_fields).toContain("target_quantity");
    const programEventCount=getDemoState().events.filter((e:any)=>e.event_type==="contract_program_updated"&&e.contract_program_id===program.body.contractProgram.id).length;
    const noOpProgramPatch=await request(`/api/v1/contract-programs/${program.body.contractProgram.id}`,auth(pm,{method:"PATCH",body:JSON.stringify({projectId:pmProjectId,targetQuantity:55,settlementUnit:"MT"})}));
    expect(noOpProgramPatch.body.noChanges).toBe(true);
    expect(getDemoState().events.filter((e:any)=>e.event_type==="contract_program_updated"&&e.contract_program_id===program.body.contractProgram.id)).toHaveLength(programEventCount);
    const pmPrograms=await request("/api/v1/contract-programs",auth(pm));
    expect(pmPrograms.body.contractPrograms.every((x:any)=>x.project_id===pmProjectId||x.id===getDemoState().projects.find((p:any)=>p.id===pmProjectId)?.contract_program_id)).toBe(true);
    const pm2=await login("pm_secondary");
    const pm2Project=await request("/api/v1/pm/projects",auth(pm2,{method:"POST",body:JSON.stringify({name:"PM2 Contract Scope",targetQuantity:30,settlementUnit:"MT",buyerId:"DEMO-BUYER-0001",basisType:"buyer_agreement",basisReference:"SIM-PM2-SCOPE",idempotencyKey:"SIM-PM2-SCOPE-001"})}));
    expect(pm2Project.status).toBe(201);
    const pm2Program=await request("/api/v1/contract-programs",auth(pm2,{method:"POST",body:JSON.stringify({projectId:pm2Project.body.project.id,name:"PM2 isolated program",targetQuantity:30,settlementUnit:"MT",cadence:"monthly"})}));
    expect(pm2Program.status).toBe(201);
    const pm2Programs=await request("/api/v1/contract-programs",auth(pm2));
    expect(pm2Programs.body.contractPrograms).toHaveLength(2);
    expect(pm2Programs.body.contractPrograms.every((x:any)=>x.project_id===pm2Project.body.project.id||x.id===pm2Project.body.project.contract_program_id)).toBe(true);
    expect(pm2Programs.body.contractPrograms.some((x:any)=>x.id===pm2Program.body.contractProgram.id)).toBe(true);
    const crossProgram=await request(`/api/v1/contract-programs/${program.body.contractProgram.id}?projectId=${encodeURIComponent(pm2Project.body.project.id)}`,auth(pm2));
    expect(crossProgram.status).toBe(404);
    const crossProgramPatch=await request(`/api/v1/contract-programs/${program.body.contractProgram.id}`,auth(pm2,{method:"PATCH",body:JSON.stringify({projectId:pm2Project.body.project.id,name:"Attempt cross-PM mutation",buyerId:"DEMO-BUYER-9999"})}));
    expect(crossProgramPatch.status).toBe(404);
    const pm2CycleWrongProgram=await request("/api/v1/cycle-policies",auth(pm2,{method:"POST",body:JSON.stringify({projectId:pm2Project.body.project.id,contractProgramId:program.body.contractProgram.id,cadence:"monthly",targetQuantity:15,generationMode:"scheduled_draft"})}));
    expect(pm2CycleWrongProgram.status).toBe(404);
    const invalidCycle=await request("/api/v1/cycle-policies",auth(pm2,{method:"POST",body:JSON.stringify({projectId:pm2Project.body.project.id,contractProgramId:pm2Program.body.contractProgram.id,cadence:"monthly",targetQuantity:0,generationMode:"scheduled_draft"})}));
    expect(invalidCycle.status).toBe(400);
    expect(invalidCycle.body.code).toBe("DEMO_CYCLE_POLICY_INVALID");
    const pm2Cycle=await request("/api/v1/cycle-policies",auth(pm2,{method:"POST",body:JSON.stringify({projectId:pm2Project.body.project.id,contractProgramId:pm2Program.body.contractProgram.id,cadence:"monthly",targetQuantity:15,generationMode:"scheduled_draft"})}));
    expect(pm2Cycle.status).toBe(201);
    const pm2Cycles=await request(`/api/v1/cycle-policies?projectId=${encodeURIComponent(pm2Project.body.project.id)}`,auth(pm2));
    expect(pm2Cycles.body.cyclePolicies).toEqual([pm2Cycle.body.cyclePolicy]);

    const adminForBuyer=await login("admin");
    const duplicateBuyerCode=await request("/api/v1/buyers",auth(adminForBuyer,{method:"POST",body:JSON.stringify({projectId:pmProjectId,name:"Duplicate Demo Buyer",code:"DEMOBUY",countryCode:"ID"})}));
    expect(duplicateBuyerCode.status).toBe(409);
    expect(duplicateBuyerCode.body.code).toBe("DEMO_BUYER_CODE_CONFLICT");
    const invalidBuyerCountry=await request("/api/v1/buyers",auth(adminForBuyer,{method:"POST",body:JSON.stringify({projectId:pmProjectId,name:"Invalid Country Buyer",code:"SIM-BUYER-X",countryCode:"IDN"})}));
    expect(invalidBuyerCountry.status).toBe(400);
    expect(invalidBuyerCountry.body.code).toBe("DEMO_BUYER_INVALID");
    const newBuyer=await request("/api/v1/buyers",auth(adminForBuyer,{method:"POST",body:JSON.stringify({projectId:pmProjectId,name:"PM2 Isolated Buyer",code:"SIM-BUYER-2",countryCode:"ID"})}));
    expect(newBuyer.status).toBe(201);
    const buyerCreatedEvent=getDemoState().events.find((e:any)=>e.event_type==="buyer_created"&&e.buyer_id===newBuyer.body.buyer.id);
    expect(buyerCreatedEvent).toMatchObject({actor_user_id:"DEMO-USER-0001",name:"PM2 Isolated Buyer",code:"SIM-BUYER-2",country_code:"ID"});
    const invalidBuyerText=await request("/api/v1/buyers",auth(adminForBuyer,{method:"POST",body:JSON.stringify({name:{notText:true},code:"SIM-BUYER-INVALID"})}));
    expect(invalidBuyerText.status).toBe(400);
    expect(invalidBuyerText.body.code).toBe("DEMO_BUYER_INVALID");
    const validBuyerPatch=await request(`/api/v1/buyers/${newBuyer.body.buyer.id}`,auth(adminForBuyer,{method:"PATCH",body:JSON.stringify({name:"PM2 Isolated Buyer Updated",countryCode:"CN"})}));
    expect(validBuyerPatch.status).toBe(200);
    const buyerUpdatedEvent=getDemoState().events.find((e:any)=>e.event_type==="buyer_updated"&&e.buyer_id===newBuyer.body.buyer.id);
    expect(buyerUpdatedEvent.changed_fields).toEqual(expect.arrayContaining(["name","country_code"]));
    const buyerEventCount=getDemoState().events.filter((e:any)=>e.event_type==="buyer_updated"&&e.buyer_id===newBuyer.body.buyer.id).length;
    const buyerNoopPatch=await request(`/api/v1/buyers/${newBuyer.body.buyer.id}`,auth(adminForBuyer,{method:"PATCH",body:JSON.stringify({name:"PM2 Isolated Buyer Updated",countryCode:"CN"})}));
    expect(buyerNoopPatch.body.noChanges).toBe(true);
    expect(getDemoState().events.filter((e:any)=>e.event_type==="buyer_updated"&&e.buyer_id===newBuyer.body.buyer.id)).toHaveLength(buyerEventCount);
    const forbiddenBuyerPatch=await request(`/api/v1/buyers/${newBuyer.body.buyer.id}`,auth(adminForBuyer,{method:"PATCH",body:JSON.stringify({buyerId:"DEMO-BUYER-0001",isActive:"yes"})}));
    expect(forbiddenBuyerPatch.status).toBe(400);
    expect(forbiddenBuyerPatch.body.code).toBe("DEMO_BUYER_PATCH_FIELDS_INVALID");
    const buyer2Project=await request("/api/v1/pm/projects",auth(pm2,{method:"POST",body:JSON.stringify({name:"PM2 Buyer-2 Contract Project",targetQuantity:20,settlementUnit:"MT",buyerId:newBuyer.body.buyer.id,basisType:"buyer_agreement",basisReference:"SIM-BUYER2-AGREEMENT",idempotencyKey:"SIM-PM2-BUYER2-001"})}));
    expect(buyer2Project.status).toBe(201);
    const wrongBuyerContract=await request("/api/v1/contracts",auth(pm2,{method:"POST",body:JSON.stringify({projectId:buyer2Project.body.project.id,buyerId:"DEMO-BUYER-0001",code:"SIM-CTR-WRONG",name:"Wrong Buyer Contract",startDate:"2026-11-30"})}));
    expect(wrongBuyerContract.status).toBe(409);
    expect(wrongBuyerContract.body.code).toBe("DEMO_CONTRACT_BUYER_MISMATCH");
    const invalidContractDate=await request("/api/v1/contracts",auth(pm2,{method:"POST",body:JSON.stringify({projectId:buyer2Project.body.project.id,buyerId:newBuyer.body.buyer.id,code:"SIM-CTR-DATE",name:"Invalid Date Contract",startDate:"bad-date"})}));
    expect(invalidContractDate.status).toBe(400);
    expect(invalidContractDate.body.code).toBe("DEMO_CONTRACT_INVALID");
    const buyer2Contract=await request("/api/v1/contracts",auth(pm2,{method:"POST",body:JSON.stringify({projectId:buyer2Project.body.project.id,buyerId:newBuyer.body.buyer.id,code:"SIM-CTR-B2",name:"PM2 Buyer 2 Contract",startDate:"2026-11-30"})}));
    expect(buyer2Contract.status).toBe(201);
    const duplicateContract=await request("/api/v1/contracts",auth(pm2,{method:"POST",body:JSON.stringify({projectId:buyer2Project.body.project.id,buyerId:newBuyer.body.buyer.id,code:"SIM-CTR-B2",name:"Duplicate Contract",startDate:"2026-11-30"})}));
    expect(duplicateContract.status).toBe(409);
    expect(duplicateContract.body.code).toBe("DEMO_CONTRACT_CODE_CONFLICT");
    const pm1Contracts=await request("/api/v1/contracts",auth(pm));
    expect(pm1Contracts.body.contracts.some((x:any)=>x.id===buyer2Contract.body.contract.id)).toBe(false);
    const pm1CrossContract=await request(`/api/v1/contracts/${buyer2Contract.body.contract.id}`,auth(pm));
    expect(pm1CrossContract.status).toBe(404);
    const pm2Contracts=await request("/api/v1/contracts",auth(pm2));
    expect(pm2Contracts.body.contracts.some((x:any)=>x.id===buyer2Contract.body.contract.id)).toBe(true);
    const pm2ContractDetail=await request(`/api/v1/contracts/${buyer2Contract.body.contract.id}?projectId=${encodeURIComponent(buyer2Project.body.project.id)}`,auth(pm2));
    expect(pm2ContractDetail.status).toBe(200);
    const finance = await login("finance");
    const generated = await request("/api/v1/reports/generate", auth(finance, { method: "POST", body: JSON.stringify({ template: "finance-demo", projectId:"DEMO-PROJECT-0001" }) }));
    expect(generated.status).toBe(201);
    expect(generated.body.run).toMatchObject({project_id:"DEMO-PROJECT-0001",created_by_user_id:"DEMO-USER-0032",status:"completed",artifactFormat:"application/json"});
    expect(generated.body.run.fileReference).toMatch(/^demo-json:\/\/report-runs\//);
    expect(generated.body.run.reportPayload.synthetic).toBe(true);
    const financeRuns=await request("/api/v1/reports/runs",auth(finance));
    expect(financeRuns.body.runs.some((x:any)=>x.id===generated.body.run.id)).toBe(true);
    const missingProjectReport=await request("/api/v1/reports/generate",auth(finance,{method:"POST",body:JSON.stringify({template:"finance-global"})}));
    expect(missingProjectReport.status).toBe(400);
    expect(missingProjectReport.body.code).toBe("DEMO_REPORT_PROJECT_REQUIRED");
    const adminForGlobalReport=await login("admin");
    const globalReport=await request("/api/v1/reports/generate",auth(adminForGlobalReport,{method:"POST",body:JSON.stringify({template:"trainer-global"})}));
    expect(globalReport.status).toBe(201);
    const adminReportRuns=await request("/api/v1/reports/runs",auth(adminForGlobalReport));
    expect(adminReportRuns.body.runs.some((x:any)=>x.id===globalReport.body.run.id)).toBe(true);
    const pm2ForReports=await login("pm_secondary");
    const pm2ReportRuns=await request("/api/v1/reports/runs",auth(pm2ForReports));
    expect(pm2ReportRuns.body.runs.some((x:any)=>x.id===generated.body.run.id)).toBe(false);
    expect(pm2ReportRuns.body.runs.some((x:any)=>x.id===globalReport.body.run.id)).toBe(false);
    const admin = await login("admin");
    const buyerIdentity = await request("/api/v1/me", auth(buyer));
    const notification = await request("/api/v1/notifications", auth(admin, { method: "POST", body: JSON.stringify({ title: "Admin test", targetUserId: buyerIdentity.body.user.id }) }));
    expect(notification.status).toBe(201);
    const buyerNotifications = await request("/api/v1/notifications", auth(buyer));
    expect(buyerNotifications.body.notifications.some((n:any)=>n.id===notification.body.notification.id)).toBe(true);
    const viewerNotificationsAfter = await request("/api/v1/notifications", auth(viewer));
    expect(viewerNotificationsAfter.body.notifications.some((n:any)=>n.id===notification.body.notification.id)).toBe(false);
    const viewerReadTarget = await request(`/api/v1/notifications/${notification.body.notification.id}/read`,auth(viewer,{method:"PATCH",body:"{}"}));
    expect(viewerReadTarget.status).toBe(404);
  });

  it("authenticates every canonical simulation persona and denies reset outside the trainer persona", async () => {
    resetDemoState();
    const directory = await request("/api/v1/demo/users");
    expect(directory.status).toBe(200);
    const personas = directory.body.users;
    expect(personas.length).toBeGreaterThanOrEqual(40);
    const personaKeys = new Set(personas.map((p:any)=>p.personaKey));
    expect(personaKeys.has("pm")).toBe(true);
    expect(personaKeys.has("pm_secondary")).toBe(true);
    for (const persona of personas) {
      const token = await login(persona.personaKey);
      const identity = await request("/api/v1/me", auth(token));
      expect(identity.status, persona.personaKey+" identity").toBe(200);
      expect(identity.body.user.id, persona.personaKey+" user id").toBe(persona.id);
      expect(identity.body.user.role, persona.personaKey+" canonical role").toBe(persona.role);
      const projects = await request("/api/v1/projects", auth(token));
      expect(projects.status, persona.personaKey+" project list").toBe(200);
      if (persona.personaKey !== "admin") {
        const reset = await request("/api/v1/demo/reset", auth(token,{method:"POST",body:"{}"}));
        expect(reset.status, persona.personaKey+" reset denial").toBe(403);
      }
    }
  });

  it("backtests project/document/configuration capabilities across all simulation personas", async () => {
    const personas = (await request("/api/v1/demo/users")).body.users;
    expect(personas.length).toBeGreaterThanOrEqual(40);
    for (const persona of personas) {
      resetDemoState();
      const token = await login(persona.personaKey);
      const projectRead = await request("/api/v1/projects", auth(token));
      expect(projectRead.status, persona.personaKey+" project list").toBe(200);
      let projectId = "DEMO-PROJECT-0001";
      if (persona.personaKey === "pm_secondary") {
        const ownProject = await request("/api/v1/projects", auth(token, { method: "POST", body: JSON.stringify({ name: "Persona Capability Project", targetQuantity: 25, settlementUnit: "MT" }) }));
        expect(ownProject.status, persona.personaKey+" own Project creation").toBe(201);
        projectId = ownProject.body.project.id;
      }
      const permissionRead = await request(`/api/v1/projects/${projectId}/my-permissions`, auth(token));
      expect(permissionRead.status, persona.personaKey+" permission projection").toBe(200);
      const permissions: string[] = permissionRead.body.permissions || [];
      const isAdmin = persona.personaKey === "admin";
      const documentRead = await request(`/api/v1/projects/${projectId}/documents`, auth(token));
      const shouldViewDocs = isAdmin || permissions.includes("documents.view");
      expect(documentRead.status, persona.personaKey+" document view").toBe(shouldViewDocs ? 200 : 403);
      const documentCreate = await request(`/api/v1/projects/${projectId}/documents`, auth(token, { method: "POST", body: JSON.stringify({ projectRequirementId: "DEMO-REQ-0001", fileReference: "SIM-ROLE-"+persona.personaKey, originalFilename: persona.personaKey+".pdf" }) }));
      const shouldCreateDocs = isAdmin || permissions.includes("documents.create");
      expect(documentCreate.status, persona.personaKey+" document create").toBe(shouldCreateDocs ? 201 : 403);
      const projectActivate = await request(`/api/v1/projects/${projectId}/activate`, auth(token, { method: "POST", body: "{}" }));
      const shouldManageProject = isAdmin || permissions.includes("project.configuration.manage");
      expect(projectActivate.status, persona.personaKey+" project configuration").toBe(shouldManageProject ? 200 : 403);
    }
  });

  it("backtests Field Capture receipt -> independent PM review -> Buyer live milestone projection", async () => {
    const field=await login("field_manager");
    const buyer=await login("buyer");
    const pm=await login("pm");
    const projectId="DEMO-PROJECT-0001";

    const before=await request("/api/v1/buyer/shipments",auth(buyer));
    expect(before.status).toBe(200);
    expect(before.body).toMatchObject({identityMapped:true,scope:"buyer-entity-linked-projects"});
    expect(before.body.shipments).toHaveLength(1);
    expect(before.body.shipments[0].milestones).toEqual([]);

    // Client-supplied Buyer IDs never widen the server-derived persona scope.
    const tampered=await request("/api/v1/buyer/shipments?buyerId=DEMO-BUYER-OTHER",auth(buyer));
    expect(tampered.body.shipments.map((p:any)=>p.id)).toEqual([projectId]);
    expect((await request("/api/v1/buyer/shipments",auth(pm))).status).toBe(403);

    const assignments=await request("/api/v1/projects/"+projectId+"/work-items",auth(field));
    expect(assignments.status).toBe(200);
    const fieldIdentity=await request("/api/v1/me",auth(field));
    const assigned=assignments.body.workItems.find((w:any)=>w.owner_role_code==="field_manager"&&w.assignee_user_id===fieldIdentity.body.user.id);
    expect(assigned).toBeTruthy();

    const captureId="a1b2c3d4-e5f6-4789-8123-abcdef123456";
    const submitted=await request("/api/v1/projects/"+projectId+"/field-captures/sync",auth(field,{
      method:"POST",body:JSON.stringify({captureId,workItemId:assigned.id,captureKind:"checkpoint",note:"Synthetic dispatch readiness confirmed.",capturedAt:"2026-12-02T08:00:00.000Z"})
    }));
    expect(submitted.status).toBe(201);
    expect(submitted.body.submission).toMatchObject({status:"submitted",reviewDecision:null});
    const replay=await request("/api/v1/projects/"+projectId+"/field-captures/sync",auth(field,{
      method:"POST",body:JSON.stringify({captureId,workItemId:assigned.id,captureKind:"checkpoint",note:"Synthetic dispatch readiness confirmed.",capturedAt:"2026-12-02T08:00:00.000Z"})
    }));
    expect(replay.status).toBe(200);
    expect(replay.body.replay).toBe(true);
    expect(replay.body.submission.id).toBe(submitted.body.submission.id);

    const wrongActor=await login("warehouse_manager");
    const wrongActorCapture=await request("/api/v1/projects/"+projectId+"/field-captures/sync",auth(wrongActor,{
      method:"POST",body:JSON.stringify({captureId:"c1b2c3d4-e5f6-4789-8123-abcdef123456",workItemId:assigned.id,captureKind:"checkpoint",note:"Wrong actor attempt.",capturedAt:"2026-12-02T08:01:00.000Z"})
    }));
    expect(wrongActorCapture.status).toBe(403);
    expect(wrongActorCapture.body.code).toBe("FIELD_CAPTURE_ASSIGNMENT_REQUIRED");

    const pendingBuyer=await request("/api/v1/buyer/shipments",auth(buyer));
    expect(pendingBuyer.body.shipments[0].milestones).toEqual([]);

    const receipt=await request("/api/v1/projects/"+projectId+"/field-captures",auth(field));
    expect(receipt.status).toBe(200);
    expect(receipt.body.canReview).toBe(false);
    expect(receipt.body.submissions).toHaveLength(1);
    expect(receipt.body.submissions[0].id).toBe(submitted.body.submission.id);

    const review=await request("/api/v1/projects/"+projectId+"/field-captures/"+submitted.body.submission.id+"/review",auth(pm,{
      method:"POST",body:JSON.stringify({decision:"accepted"})
    }));
    expect(review.status).toBe(200);
    expect(review.body.submission.reviewDecision).toBe("accepted");
    const secondReview=await request("/api/v1/projects/"+projectId+"/field-captures/"+submitted.body.submission.id+"/review",auth(pm,{
      method:"POST",body:JSON.stringify({decision:"accepted"})
    }));
    expect(secondReview.status).toBe(409);
    expect(secondReview.body.code).toBe("FIELD_CAPTURE_FINAL_DECISION");

    const after=await request("/api/v1/buyer/shipments",auth(buyer));
    expect(after.status).toBe(200);
    expect(after.body.shipments[0].milestones).toHaveLength(1);
    expect(after.body.shipments[0].milestones[0]).toMatchObject({
      id:submitted.body.submission.id,label:assigned.title,status:"verified",source:"field_capture"
    });
    expect(after.body.shipments[0].milestones[0]).not.toHaveProperty("note");
    expect(after.body.shipments[0].milestones[0]).not.toHaveProperty("latitude");
    expect(after.body.shipments[0].milestones[0]).not.toHaveProperty("evidenceObjectKey");

    const secondId="b1b2c3d4-e5f6-4789-8123-abcdef123456";
    const rejected=await request("/api/v1/projects/"+projectId+"/field-captures/sync",auth(field,{
      method:"POST",body:JSON.stringify({captureId:secondId,workItemId:assigned.id,captureKind:"exception",note:"Synthetic discrepancy awaiting investigation.",capturedAt:"2026-12-02T08:10:00.000Z"})
    }));
    expect(rejected.status).toBe(201);
    const rejectedReview=await request("/api/v1/projects/"+projectId+"/field-captures/"+rejected.body.submission.id+"/review",auth(pm,{
      method:"POST",body:JSON.stringify({decision:"rejected",reason:"Evidence does not support the milestone."})
    }));
    expect(rejectedReview.status).toBe(200);
    const finalBuyer=await request("/api/v1/buyer/shipments",auth(buyer));
    expect(finalBuyer.body.shipments[0].milestones).toHaveLength(1);
    expect(finalBuyer.body.shipments[0].milestones[0].id).toBe(submitted.body.submission.id);
  });

  it("runs assigned transporter/driver trips and checker verification with strict persona scope", async () => {
    const admin=await login("admin");
    const transporter=await login("transporter");
    const driver=await login("driver");
    const checker=await login("checker");
    const warehouse=await login("warehouse_officer");
    const buyer=await login("buyer");
    const list=await request("/api/v1/truck-trips?projectId=DEMO-PROJECT-0001",auth(transporter));
    expect(list.status).toBe(200);
    expect(list.body.truckTrips).toHaveLength(1);
    expect(list.body.truckTrips[0]).toMatchObject({id:"SD-TRIP-001",transporter_user_id:getDemoState().users.transporter.id,status:"assigned"});
    expect((await request("/api/v1/truck-trips?projectId=DEMO-PROJECT-0001",auth(driver))).body.truckTrips).toHaveLength(1);
    expect((await request("/api/v1/truck-trips?projectId=DEMO-PROJECT-0001",auth(buyer))).status).toBe(403);
    expect((await request("/api/v1/truck-trips/SD-TRIP-001",auth(admin))).status).toBe(200);
    expect((await request("/api/v1/truck-trips/DEMO-TRIP-OTHER",auth(transporter))).status).toBe(404);

    const departure=await request("/api/v1/tracking-events",auth(driver,{
      method:"POST",
      body:JSON.stringify({projectId:"DEMO-PROJECT-0001",tripId:"SD-TRIP-001",eventType:"departure",description:"Synthetic departure from demo PKS",actorUserId:"FORGED-USER"})
    }));
    expect(departure.status).toBe(201);
    expect(departure.body.trackingEvent).toMatchObject({event_type:"departure",actor_user_id:getDemoState().users.driver.id,source:"manual_trial_synthetic"});
    expect(departure.body.truckTrip.status).toBe("in_transit");

    const verify=await request("/api/v1/tracking-events",auth(checker,{
      method:"POST",
      body:JSON.stringify({projectId:"DEMO-PROJECT-0001",tripId:"SD-TRIP-001",eventType:"checkpoint_verified",description:"Synthetic independent checkpoint review"})
    }));
    expect(verify.status).toBe(201);
    expect(verify.body.trackingEvent.actor_user_id).not.toBe(departure.body.trackingEvent.actor_user_id);
    const receiptPayload={projectId:"DEMO-PROJECT-0001",tripId:"SD-TRIP-001",quantity:25,unit:"MT",idempotencyKey:"SD-WR-KEY-001",notes:"Synthetic warehouse hand-off"};
    const receipt=await request("/api/v1/warehouse-receipts",auth(warehouse,{method:"POST",body:JSON.stringify(receiptPayload)}));
    expect(receipt.status).toBe(201);
    expect(receipt.body.warehouseReceipt).toMatchObject({received_quantity:25,planned_quantity:25,variance_quantity:0,status:"received",received_by:getDemoState().users.warehouse_officer.id});
    expect(receipt.body.truckTrip.status).toBe("received");
    const replay=await request("/api/v1/warehouse-receipts",auth(warehouse,{method:"POST",body:JSON.stringify(receiptPayload)}));
    expect(replay.status).toBe(200);
    expect(replay.body.replay).toBe(true);
    const forgedReceipt=await request("/api/v1/warehouse-receipts",auth(transporter,{method:"POST",body:JSON.stringify({...receiptPayload,idempotencyKey:"SIM-WR-KEY-FORGED"})}));
    expect(forgedReceipt.status).toBe(403);

    const forged=await request("/api/v1/tracking-events",auth(driver,{
      method:"POST",
      body:JSON.stringify({projectId:"DEMO-PROJECT-0001",tripId:"SD-TRIP-001",eventType:"checkpoint_verified",description:"Driver cannot self-verify"})
    }));
    expect(forged.status).toBe(403);
    const invalidTrip=await request("/api/v1/tracking-events",auth(driver,{method:"POST",body:JSON.stringify({projectId:"DEMO-PROJECT-0001",tripId:"DEMO-TRIP-OTHER",eventType:"departure",description:"Wrong trip"})}));
    expect(invalidTrip.status).toBe(404);
    const events=await request("/api/v1/tracking-events/trip/SD-TRIP-001",auth(checker));
    expect(events.body.trackingEvents).toHaveLength(3);
  });

  it("holds a warehouse receipt outside the one-percent tolerance for independent review", async () => {
    const warehouse=await login("warehouse_manager");
    const result=await request("/api/v1/warehouse-receipts",auth(warehouse,{
      method:"POST",
      body:JSON.stringify({projectId:"DEMO-PROJECT-0001",tripId:"SD-TRIP-001",quantity:24.5,unit:"MT",idempotencyKey:"SD-WR-VARIANCE-001",notes:"Synthetic variance test"})
    }));
    expect(result.status).toBe(201);
    expect(result.body.warehouseReceipt).toMatchObject({planned_quantity:25,received_quantity:24.5,variance_quantity:-0.5,status:"requires_review"});
    expect(result.body.truckTrip.status).toBe("receipt_exception");
    expect(getDemoState().warehouseReceipts).toHaveLength(1);
  });

  it("executes synthetic operating profile, inventory, allocation, finance, documents and reporting workflows", async () => {
    const admin=await login("admin"), projectId="DEMO-PROJECT-0001";
    const post=(path:string,body:any)=>request(path,auth(admin,{method:"POST",body:JSON.stringify(body)}));
    const inventoryController=await login("inventory_controller");
    const postInventory=(path:string,body:any)=>request(path,auth(inventoryController,{method:"POST",body:JSON.stringify(body)}));
    const profile=await request(`/api/v1/projects/${projectId}/operating-profile`,auth(admin,{method:"PUT",body:JSON.stringify({originPksId:"SIM-PKS-01",destinationPortId:"SIM-PORT-01",productCode:"PKE",targetQuantityMt:80})}));
    expect(profile.status).toBe(200);
    const pm=await login("pm");
    const contractUpdate=await request("/api/v1/contracts/DEMO-CONTRACT-0001",auth(pm,{method:"PATCH",body:JSON.stringify({name:"Demo Export Contract — reviewed"})}));
    expect(contractUpdate.status).toBe(200);
    const deniedLot=await request("/api/v1/inventory-lots",auth(await login("pm"),{method:"POST",body:JSON.stringify({projectId,lotCode:"SIM-LOT-DENIED",quantityMt:10})}));
    expect(deniedLot.status).toBe(403);
    const lot=await postInventory("/api/v1/inventory-lots",{projectId,lotCode:"SIM-LOT-UT-01",quantityMt:100});
    expect(lot.status).toBe(201);
    const movement=await postInventory("/api/v1/inventory-movements",{projectId,lotId:lot.body.inventoryLot.id,movementType:"adjustment_out",quantityMt:5});
    expect(movement.status).toBe(201);
    const reserve=await postInventory("/api/v1/inventory-reservations",{projectId,lotId:lot.body.inventoryLot.id,quantityMt:20});
    expect(reserve.status).toBe(201);
    const shippingAgent=await login("shipping_agent");
    const shipment=await request("/api/v1/shipments",auth(shippingAgent,{method:"POST",body:JSON.stringify({projectId,shipmentCode:"SIM-SHIP-UT-001",quantityMt:40,unit:"MT"})}));
    expect(shipment.status).toBe(201);
    const alloc=await postInventory("/api/v1/shipment-allocations",{projectId,lotId:lot.body.inventoryLot.id,shipmentId:shipment.body.shipment.id,quantityMt:30});
    expect(alloc.status).toBe(201);
    const invalidAlloc=await postInventory("/api/v1/shipment-allocations",{projectId,lotId:lot.body.inventoryLot.id,shipmentId:shipment.body.shipment.id,quantityMt:11});
    expect(invalidAlloc.status).toBe(409);
    expect(invalidAlloc.body.code).toBe("DEMO_ALLOCATION_EXCEEDS_SHIPMENT");
    const hold=await postInventory("/api/v1/inventory-holds",{projectId,lotId:lot.body.inventoryLot.id,reason:"Synthetic QC hold pending review"});
    expect(hold.status).toBe(201);

    expect((await post("/api/v1/fx-rates",{currencyCode:"USD",rate:15800})).status).toBe(201);
    expect((await post("/api/v1/fx-exposure",{projectId,currencyCode:"USD",amount:25000})).status).toBe(201);
    const je=await post("/api/v1/journal-entries",{projectId,reference:"SIM-JE-01",description:"Balanced synthetic trial"});
    expect(je.status).toBe(201);
    expect((await post("/api/v1/journal-lines",{journalEntryId:je.body.journalEntry.id,accountCode:"1100",debit:1000,credit:0})).status).toBe(201);
    expect((await post("/api/v1/journal-lines",{journalEntryId:je.body.journalEntry.id,accountCode:"4100",debit:0,credit:1000})).status).toBe(201);
    const posted=await post(`/api/v1/journal-entries/${je.body.journalEntry.id}/post`,{});
    expect(posted.status).toBe(200); expect(posted.body.journalEntry.status).toBe("posted");
    const unbalanced=await post("/api/v1/journal-entries",{projectId,reference:"SIM-JE-02",description:"Must not post"});
    expect((await post(`/api/v1/journal-entries/${unbalanced.body.journalEntry.id}/post`,{})).status).toBe(409);

    const req=await post("/api/v1/project-export-document-requirements",{projectId,documentCode:"SIM-COO",documentName:"Synthetic COO"});
    expect(req.status).toBe(201);
    const doc=await post("/api/v1/project-export-documents",{projectId,projectRequirementId:req.body.projectExportDocumentRequirement.id,fileName:"SIM-coo.pdf"});
    expect(doc.status).toBe(201);
    expect(doc.body.projectExportDocument.binary_transfer_status).toBe("not_uploaded_demo");
    const reg=await post("/api/v1/regulatory-sources",{title:"Synthetic customs reference",countryCode:"CN",sourceUrl:"https://example.invalid/rule"});
    expect(reg.status).toBe(201);
    expect(reg.body.regulatorySource.verification_status).toBe("pending_review");
    const compliance=await post("/api/v1/compliance-check",{projectId});
    expect(compliance.status).toBe(200);
    const platformAdmin=await login("platform_admin");
    const sourceReview=await request(`/api/v1/regulatory-sources/${reg.body.regulatorySource.id}`,auth(platformAdmin,{method:"PATCH",body:JSON.stringify({decision:"reviewed_unverified",reason:"Independent synthetic source review"})}));
    expect(sourceReview.status).toBe(200);
    expect(sourceReview.body.regulatorySource.verification_status).toBe("reviewed_unverified");
    const complianceReview=await request(`/api/v1/compliance-check/${compliance.body.complianceResult.id}/review`,auth(platformAdmin,{method:"POST",body:JSON.stringify({decision:"accepted",reason:"Independent synthetic checklist review"})}));
    expect(complianceReview.status).toBe(200);
    expect(complianceReview.body.complianceResult.compliant).toBe(null);
    const schedule=await post("/api/v1/reports/schedules",{projectId,template:"portfolio-summary",cron:"0 8 * * 1"});
    expect(schedule.status).toBe(201);
    expect((await post("/api/v1/reports/scheduler/run-due",{})).status).toBe(202);
    for(const type of ["inventory_lot_created","inventory_movement_recorded","inventory_reserved","shipment_allocation_created","inventory_hold_created","journal_entry_posted","project_document_metadata_created","compliance_check_run","report_schedule_created"])
      expect(getDemoState().events.some((e:any)=>e.event_type===type),type).toBe(true);
    const workflow=await post("/api/v1/workflows",{projectId,name:"Synthetic export approval",steps:[{name:"PM review"},{name:"Independent checker"}]});
    expect(workflow.status).toBe(201); expect(workflow.body.workflow.status).toBe("draft");
    const auditExport=await post("/api/v1/reports/export/audit",{});
    expect(auditExport.status).toBe(200); expect(auditExport.body.export.binary_file_created).toBe(false);
    const privileged=await request("/api/v1/audit/privileged-actions",auth(platformAdmin,{method:"POST",body:JSON.stringify({action:"uat.synthetic.review",reason:"Synthetic privileged action audit verification"})}));
    expect(privileged.status).toBe(201);
    const targetSession=await login("cashier");
    const revoke=await request("/api/v1/auth/revoke-session",auth(platformAdmin,{method:"POST",body:JSON.stringify({sessionToken:targetSession})}));
    expect(revoke.status).toBe(200);
    expect((await request("/api/v1/me",auth(targetSession))).status).toBe(401);
    const warehouse=await login("warehouse_manager");
    const receipt=await request("/api/v1/warehouse-receipts",auth(warehouse,{method:"POST",body:JSON.stringify({projectId:"DEMO-PROJECT-0001",tripId:"SD-TRIP-001",quantity:24.5,unit:"MT",idempotencyKey:"SD-WR-REVIEW-001"})}));
    expect(receipt.status).toBe(201); expect(receipt.body.warehouseReceipt.status).toBe("requires_review");
    const checker=await login("checker");
    const review=await request(`/api/v1/warehouse-receipts/${receipt.body.warehouseReceipt.id}`,auth(checker,{method:"PATCH",body:JSON.stringify({action:"confirm",reason:"Independent synthetic receipt review"})}));
    expect(review.status).toBe(200); expect(review.body.warehouseReceipt.reviewed_by).toBe(getDemoState().users.checker.id);
    const dispatcher=await login("dispatcher");
    const trip=await request("/api/v1/truck-trips",auth(dispatcher,{method:"POST",body:JSON.stringify({projectId:"DEMO-PROJECT-0001",driverUserId:getDemoState().users.driver.id,transporterUserId:getDemoState().users.transporter.id,plannedQuantity:12,unit:"MT",origin:"SIM-PKS",destination:"SIM-Warehouse"})}));
    expect(trip.status).toBe(201); expect(trip.body.truckTrip.source).toBe("manual_trial_synthetic");
  });

  it("enforces owner policy: payment execution is prohibited while payment reporting remains readable", async () => {
    const financeViewer=await login("cashier");
    const beforeEvents=getDemoState().events.length;
    const beforeState=JSON.stringify(getDemoState());
    const readable=await request("/api/v1/payment-instructions",auth(financeViewer));
    expect(readable.status).toBe(200);
    expect(readable.body.demo).toBe(true);
    expect(Array.isArray(readable.body.paymentInstructions)).toBe(true);

    const denied=await request("/api/v1/payment-instructions",auth(financeViewer,{method:"POST",body:JSON.stringify({projectId:"DEMO-PROJECT-0001",amount:100})}));
    expect(denied.status).toBe(503);
    expect(denied.body.code).toBe("PAYMENT_UNAVAILABLE");
    expect(getDemoState().events).toHaveLength(beforeEvents);
    expect(JSON.stringify(getDemoState())).toBe(beforeState);

    const amendment=await request("/api/v1/payment-instructions/DEMO-PAYMENT-0001",auth(financeViewer,{method:"PATCH",body:JSON.stringify({status:"settled"})}));
    expect(amendment.status).toBe(503);
    expect(amendment.body.code).toBe("PAYMENT_UNAVAILABLE");
    expect(JSON.stringify(getDemoState())).toBe(beforeState);
  });

  it("supports Platform Admin canonical membership assignment and non-PM role revocation", async () => {
    const platformAdmin=await login("platform_admin");
    const governance=await request("/api/v1/admin/projects/DEMO-PROJECT-0001/pm-governance",auth(platformAdmin));
    expect(governance.status).toBe(200);
    expect(governance.body.roles.some((x:any)=>x.role_code==="checker")).toBe(true);
    const pmAssignment=governance.body.members.find((x:any)=>(x.role_assignments||[]).some((a:any)=>a.roleCode==="pm"));
    expect(pmAssignment.role_assignments[0].roleCode).toBe("pm");
    const assigned=await request("/api/v1/admin/projects/DEMO-PROJECT-0001/members",auth(platformAdmin,{method:"POST",body:JSON.stringify({userId:"DEMO-USER-0041",projectRoleId:"DEMO-ROLE-CHECKER",reason:"Synthetic role assignment test"})}));
    expect(assigned.status).toBe(201);
    expect(assigned.body.member.roleAssignment).toMatchObject({role_code:"checker",is_active:true});
    const forbiddenPm=await request("/api/v1/admin/projects/DEMO-PROJECT-0001/members",auth(platformAdmin,{method:"POST",body:JSON.stringify({userId:"DEMO-USER-0041",projectRoleId:"DEMO-ROLE-PM",reason:"Must use PM appointment"})}));
    expect(forbiddenPm.status).toBe(409);
    expect(forbiddenPm.body.code).toBe("DEMO_PM_APPOINTMENT_REQUIRED");
    const revoked=await request("/api/v1/projects/DEMO-PROJECT-0001/role-assignments/"+assigned.body.member.roleAssignment.id+"/revoke",auth(platformAdmin,{method:"POST",body:JSON.stringify({reason:"Synthetic role removal"})}));
    expect(revoked.status).toBe(200);
    expect(revoked.body.membershipPreserved).toBe(true);
  });

  it("supports the UI journal-entry line route and preserves accounting project scope", async () => {
    const accounting=await login("accounting");
    const entry=await request("/api/v1/journal-entries",auth(accounting,{method:"POST",body:JSON.stringify({projectId:"DEMO-PROJECT-0001",description:"Synthetic journal entry",reference:"SIM-JE-001",currencyCode:"IDR"})}));
    expect(entry.status).toBe(201);
    const line=await request("/api/v1/journal-entries/"+entry.body.journalEntry.id+"/lines",auth(accounting,{method:"POST",body:JSON.stringify({accountCode:"1000",debit:1000,credit:0,memo:"Synthetic debit"})}));
    expect(line.status).toBe(201);
    expect(line.body.journalLine.journal_entry_id).toBe(entry.body.journalEntry.id);
  });

  it("supports Project PKS participation, candidate and product requirement workflows with review separation", async () => {
    const pm=await login("pm");
    const catalog=await request("/api/v1/projects/DEMO-PROJECT-0001/pks-sites/catalog",auth(pm));
    expect(catalog.status).toBe(200);
    expect(catalog.body.facilities[0]).toMatchObject({id:"DEMO-FACILITY-0001",is_seed_data:true});
    const linked=await request("/api/v1/projects/DEMO-PROJECT-0001/pks-sites",auth(pm,{method:"POST",body:JSON.stringify({pksSiteId:"DEMO-FACILITY-0001",status:"proposed"})}));
    expect(linked.status).toBe(201);
    const edited=await request("/api/v1/projects/DEMO-PROJECT-0001/pks-sites/"+linked.body.participation.id,auth(pm,{method:"PATCH",body:JSON.stringify({contractedCapacityMtMonth:1200,allocatedCapacityMtMonth:800,projectFacilityLabel:"Synthetic Project PKS"})}));
    expect(edited.status).toBe(200);
    expect(edited.body.participation).toMatchObject({contracted_capacity_mt_month:1200,allocated_capacity_mt_month:800,project_facility_label:"Synthetic Project PKS"});

    const candidate=await request("/api/v1/projects/DEMO-PROJECT-0001/pks-candidates",auth(pm,{method:"POST",body:JSON.stringify({candidateType:"organization",candidateName:"Synthetic Candidate",sourceName:"Training Fixture",sourceReference:"SIM-CANDIDATE-001"})}));
    expect(candidate.status).toBe(201);
    expect(candidate.body.candidate.verification_status).toBe("unverified");
    const forbiddenReview=await request("/api/v1/projects/DEMO-PROJECT-0001/pks-candidates/"+candidate.body.candidate.id,auth(pm,{method:"PATCH",body:JSON.stringify({verificationStatus:"verified"})}));
    expect(forbiddenReview.status).toBe(403);
    const admin=await login("admin");
    const reviewed=await request("/api/v1/projects/DEMO-PROJECT-0001/pks-candidates/"+candidate.body.candidate.id,auth(admin,{method:"PATCH",body:JSON.stringify({verificationStatus:"verified"})}));
    expect(reviewed.status).toBe(200);
    expect(reviewed.body.candidate.verification_status).toBe("verified");

    const requirements=await request("/api/v1/projects/DEMO-PROJECT-0001/product-requirements",auth(pm));
    expect(requirements.status).toBe(200);
    const requirement=await request("/api/v1/projects/DEMO-PROJECT-0001/product-requirements",auth(pm,{method:"POST",body:JSON.stringify({productId:"DEMO-PRODUCT-0001",requirementCode:"PKE-SIM-001",specificationLabel:"Synthetic PKE specification",sourceReference:"SIM-SPEC-001",measurementBasis:"as_received",specificationData:{numeric_limits:null},testMethods:{identity:"visual inspection"}})}));
    expect(requirement.status).toBe(201);
    expect(requirement.body.requirement.approval_status).toBe("draft");
    const update=await request("/api/v1/projects/DEMO-PROJECT-0001/product-requirements/"+requirement.body.requirement.id,auth(pm,{method:"PATCH",body:JSON.stringify({specificationLabel:"Revised synthetic PKE specification"})}));
    expect(update.status).toBe(200);
    expect(update.body.requirement.approval_status).toBe("draft");
  });

  it("supports finance subledger reads, AP/AR draft capture and cash-advance reporting without payment execution", async () => {
    const finance=await login("finance");
    expect((await request("/api/v1/currencies",auth(finance))).body.currencies.length).toBeGreaterThan(0);
    expect((await request("/api/v1/vendors?projectId=DEMO-PROJECT-0001",auth(finance))).body.vendors).toHaveLength(1);
    expect((await request("/api/v1/buyers?projectId=DEMO-PROJECT-0001",auth(finance))).body.buyers).toHaveLength(1);
    const ap=await request("/api/v1/ap-invoices",auth(finance,{method:"POST",body:JSON.stringify({projectId:"DEMO-PROJECT-0001",supplierId:"DEMO-SUPPLIER-0001",invoiceNumber:"SIM-AP-001",invoiceDate:"2026-12-04",currencyCode:"USD",invoiceAmount:1000,taxAmount:110})}));
    expect(ap.status).toBe(201);
    expect(ap.body.apInvoice).toMatchObject({verification_status:"pending",three_way_match:false,paid_amount:0,outstanding_amount:1110});
    const ar=await request("/api/v1/ar-invoices",auth(finance,{method:"POST",body:JSON.stringify({projectId:"DEMO-PROJECT-0001",buyerMasterId:"DEMO-BUYER-0001",invoiceNumber:"SIM-AR-001",invoiceDate:"2026-12-04",currencyCode:"USD",invoiceAmount:2500,acceptedQuantity:25,unit:"MT",sellingPrice:100})}));
    expect(ar.status).toBe(201);
    expect(ar.body.arInvoice).toMatchObject({approval_status:"pending",settlement_status:"open",total_amount:2500});
    expect((await request("/api/v1/ap-invoices?projectId=DEMO-PROJECT-0001",auth(finance))).body.apInvoices).toHaveLength(1);
    expect((await request("/api/v1/ar-invoices?projectId=DEMO-PROJECT-0001",auth(finance))).body.arInvoices).toHaveLength(1);
    const advances=await request("/api/v1/cash-advances?projectId=DEMO-PROJECT-0001",auth(finance));
    expect(advances.status).toBe(200);
    expect(advances.body).toMatchObject({canApprove:true,canViewAll:true,canRequest:false});
    expect(advances.body.cashAdvances).toHaveLength(1);
    expect(advances.body.cashAdvances[0]).toMatchObject({id:"DEMO-CASH-ADVANCE-0001",approval_status:"pending",training_seed:true});
    const pm=await login("pm");
    const deniedDecision=await request("/api/v1/cash-advances/DEMO-CASH-ADVANCE-0001/decision",auth(pm,{method:"PATCH",body:JSON.stringify({decision:"approved"})}));
    expect(deniedDecision.status).toBe(403);
    const approved=await request("/api/v1/cash-advances/DEMO-CASH-ADVANCE-0001/decision",auth(finance,{method:"PATCH",body:JSON.stringify({decision:"approved"})}));
    expect(approved.status).toBe(200);
    expect(approved.body.cashAdvance.approval_status).toBe("approved");
    expect(getDemoState().events.some((x:any)=>x.event_type==="cash_advance_decided")).toBe(true);
    expect(getDemoState().events.some((x:any)=>/payment.*execut/i.test(x.event_type))).toBe(false);
    const movements=await request("/api/v1/inventory-movements?projectId=DEMO-PROJECT-0001",auth(pm));
    expect(movements.status).toBe(200);
  });

  it("generates synthetic JSON reports and enforces PM-to-Funder share/revoke visibility", async () => {
    // Isolate this test from the seeded SD-176 Funder report used by the browser handover scenario.
    getDemoState().funderReportShares.splice(0);
    getDemoState().reportRuns.splice(0);
    const finance=await login("finance");
    const generated=await request("/api/v1/reports/generate",auth(finance,{method:"POST",body:JSON.stringify({projectId:"DEMO-PROJECT-0001",templateId:"DEMO-TPL-001"})}));
    expect(generated.status).toBe(201);
    expect(generated.body.run).toMatchObject({status:"completed",artifactFormat:"application/json"});
    expect(String(generated.body.run.fileReference)).toMatch(/^demo-json:\/\/report-runs\//);
    const funderUser=getDemoState().users.funder;
    const pm=await login("pm");
    const shared=await request("/api/v1/projects/DEMO-PROJECT-0001/funder/report-shares",auth(pm,{method:"POST",body:JSON.stringify({reportRunId:generated.body.run.id,funderUserId:funderUser.id})}));
    expect(shared.status).toBe(201);
    const funder=await login("funder");
    const visible=await request("/api/v1/funder/shared-reports?projectId=DEMO-PROJECT-0001",auth(funder));
    expect(visible.status).toBe(200);
    expect(visible.body.reports).toHaveLength(1);
    expect(visible.body.reports[0].reportPayload.synthetic).toBe(true);
    const revoked=await request("/api/v1/projects/DEMO-PROJECT-0001/funder/report-shares/"+shared.body.share.id+"/revoke",auth(pm,{method:"PATCH",body:JSON.stringify({reason:"Training share ended"})}));
    expect(revoked.status).toBe(200);
    expect((await request("/api/v1/funder/shared-reports?projectId=DEMO-PROJECT-0001",auth(funder))).body.reports).toHaveLength(0);
  });

  it("keeps binary storage transfer and external identity-provider reset explicitly unavailable in Manual Trial", async () => {
    const admin=await login("admin");
    const blocked=[
      ["/api/v1/storage/presigned-upload","POST",{projectId:"DEMO-PROJECT-0001",filename:"SIM.pdf"}],
      ["/api/v1/storage/presigned-download/SIM-file.pdf","GET",null],
      ["/api/v1/admin/users/DEMO-USER-0001/password-reset","POST",{}],
    ] as const;
    for(const [path,method,body] of blocked) {
      const result=await request(path,auth(admin,{method,body:body?JSON.stringify(body):undefined}));
      expect(result.status).toBe(501,path);
      expect(result.body.code).toBe("DEMO_NOT_AVAILABLE");
    }
  });


  it("maps SD-176 cross-module quantities and references through supported Manual Trial domain APIs", async () => {
    // Values below mirror the persisted SD-176-ALL-MODULES module_data payload.
    // Manual Trial remains isolated in-memory; this does not write to Neon.
    const sourceModuleData: Record<string, any> = Object.fromEntries([
      "loading","shipment","transport","accounting","production","settlement","procurement","ai_knowledge",
      "maritime_ais","fx_management","finance_budget","port_logistics","product_quality","buyer_commercial",
      "export_documents","storage_evidence","supplier_facility","project_governance","identity_governance",
      "inventory_warehouse","reporting_dashboard","regulatory_compliance","workflow_audit_notifications",
    ].map((key) => [key, {}]));
    Object.assign(sourceModuleData, {
          "loading": {
                "ticket_id": "SD-LOAD-TICKET-001",
                "planned_mt": 4800,
                "segment_id": "SD-LOAD-SEG-001",
                "accepted_mt": 4785,
                "operation_id": "SD-LOAD-001",
                "acceptance_id": "SD-LOAD-ACCEPT-001",
                "acceptance_status": "simulation"
          },
          "shipment": {
                "event_ids": [
                      "SD-SHIP-EVT-001",
                      "SD-SHIP-EVT-002"
                ],
                "project_id": "SD-PROJECT-001",
                "shipped_mt": 4785,
                "shipment_id": "SD-SHIP-001",
                "allocated_mt": 4785,
                "allocation_id": "SD-SHIP-ALLOC-001"
          },
          "transport": {
                "trip_id": "SD-TRIP-001",
                "driver_id": "SD-DRIVER-001",
                "gps_status": "simulated",
                "project_id": "SD-PROJECT-001",
                "vehicle_id": "SD-TRUCK-001",
                "shipment_id": "SD-SHIP-001",
                "checkpoint_ids": [
                      "SD-CHK-001",
                      "SD-CHK-002"
                ],
                "transport_leg_id": "SD-LEG-001"
          },
          "accounting": {
                "balanced": true,
                "debit_total": 75603000,
                "credit_total": 75603000,
                "posting_status": "simulation",
                "journal_entry_id": "SD-JE-001"
          },
          "production": {
                "actual_mt": 4920,
                "planned_mt": 5000,
                "project_id": "SD-PROJECT-001",
                "variance_mt": 80,
                "packing_batch_id": "SD-PACK-BATCH-001",
                "production_batch_id": "SD-PROD-BATCH-001"
          },
          "settlement": {
                "reconciled_mt": 4785,
                "payment_execution": false,
                "settlement_status": "pending",
                "settlement_checklist_id": "SD-SETTLEMENT-001"
          },
          "procurement": {
                "project_id": "SD-PROJECT-001",
                "quantity_mt": 5000,
                "supplier_id": "SD-SUPPLIER-001",
                "commitment_id": "SD-COMMIT-001",
                "approval_state": "simulation_only",
                "requisition_id": "SD-PR-001",
                "goods_receipt_id": "SD-GR-001",
                "purchase_order_id": "SD-PO-001"
          },
          "ai_knowledge": {
                "ai_run_id": "SD-AI-RUN-001",
                "auto_approval": false,
                "grounding_status": "synthetic_unverified",
                "recommendation_id": "SD-AI-REC-001",
                "knowledge_document_id": "SD-KNOWLEDGE-DOC-001"
          },
          "maritime_ais": {
                "vessel_id": "SD-VESSEL-001",
                "voyage_id": "SD-VOYAGE-001",
                "position_id": "SD-AIS-POS-001",
                "ais_source_id": "SD-AIS-SOURCE-001",
                "provider_state": "unavailable_simulated",
                "position_verification": "unverified"
          },
          "fx_management": {
                "rate": 15800,
                "fx_rate_id": "SD-FX-RATE-001",
                "exposure_id": "SD-FX-EXPOSURE-001",
                "base_currency": "USD",
                "scenario_only": true,
                "quote_currency": "IDR",
                "exposure_amount": 478500
          },
          "finance_budget": {
                "rab_id": "SD-RAB-001",
                "ap_invoice_id": "SD-AP-001",
                "ar_invoice_id": "SD-AR-001",
                "cash_schedule_id": "SD-CASH-SCHED-001",
                "payment_execution": "out_of_scope",
                "cost_obligation_id": "SD-COST-OBL-001"
          },
          "port_logistics": {
                "port_id": "SD-PORT-001",
                "berth_id": "SD-BERTH-001",
                "route_id": "SD-ROUTE-001",
                "suitability": "unverified",
                "terminal_id": "SD-TERM-001",
                "tide_observation_id": "SD-TIDE-001",
                "depth_observation_id": "SD-DEPTH-001"
          },
          "product_quality": {
                "sample_id": "SD-SAMPLE-001",
                "product_id": "SD-PRODUCT-PKE-001",
                "impurity_pct": 3,
                "moisture_pct": 8.5,
                "specification_id": "SD-SPEC-001",
                "quality_result_id": "SD-QC-RESULT-001",
                "verification_status": "unverified"
          },
          "buyer_commercial": {
                "buyer_id": "SD-BUYER-001",
                "currency": "USD",
                "incoterm": "FOB",
                "project_id": "SD-PROJECT-001",
                "contract_id": "SD-CONTRACT-001",
                "quantity_mt": 5000,
                "product_code": "SD-PKE",
                "requirement_id": "SD-BUYER-REQ-001",
                "commercial_basis": "simulation_agreement"
          },
          "export_documents": {
                "checksum": "SIMULATED-NOT-A-REAL-HASH",
                "document_ids": [
                      "SD-DOC-COA-001",
                      "SD-DOC-INVOICE-001",
                      "SD-DOC-PACKING-001",
                      "SD-DOC-BL-001",
                      "SD-DOC-COO-001"
                ],
                "requirement_set_id": "SD-DOC-REQ-001",
                "storage_object_key": "SD-DOCUMENTS/SD-SHIP-001/SD-COA.pdf"
          },
          "storage_evidence": {
                "bucket": "pke-private-documents",
                "object_key": "SD-DOCUMENTS/SD-SHIP-001/SD-COA.pdf",
                "object_exists": false,
                "sha256_verified": false
          },
          "supplier_facility": {
                "pks_id": "SD-PKS-001",
                "project_id": "SD-PROJECT-001",
                "supplier_id": "SD-SUPPLIER-001",
                "participation_id": "SD-SUPPLY-PART-001",
                "capacity_record_id": "SD-CAPACITY-001",
                "available_capacity_mt": 6500
          },
          "project_governance": {
                "status": "simulation",
                "project_id": "SD-PROJECT-001",
                "project_code": "SD-PROJECT-001",
                "idempotency_key": "SD-IDEMP-PROJECT-001",
                "created_after_pm_appointment": true
          },
          "identity_governance": {
                "users": [
                      {
                            "id": "SD-USER-ADMIN-001",
                            "role": "admin"
                      },
                      {
                            "id": "SD-USER-PM-001",
                            "role": "pm"
                      },
                      {
                            "id": "SD-USER-BUYER-001",
                            "role": "buyer"
                      }
                ],
                "ownership": {
                      "id": "SD-PM-OWN-001",
                      "pm_user_id": "SD-USER-PM-001",
                      "project_id": "SD-PROJECT-001"
                },
                "appointment": {
                      "id": "SD-PM-APPT-001",
                      "status": "active",
                      "pm_user_id": "SD-USER-PM-001",
                      "appointed_by": "SD-USER-ADMIN-001"
                },
                "buyer_mapping": {
                      "id": "SD-BUYER-MAP-001",
                      "user_id": "SD-USER-BUYER-001",
                      "buyer_id": "SD-BUYER-001"
                },
                "visibility_grant": {
                      "id": "SD-BUYER-GRANT-001",
                      "buyer_id": "SD-BUYER-001",
                      "project_id": "SD-PROJECT-001"
                }
          },
          "inventory_warehouse": {
                "lot_id": "SD-LOT-001",
                "project_id": "SD-PROJECT-001",
                "receipt_id": "SD-WH-RECEIPT-001",
                "movement_id": "SD-MOVE-001",
                "reserved_mt": 4800,
                "available_mt": 4920,
                "warehouse_id": "SD-WH-001",
                "reservation_id": "SD-RESERVATION-001",
                "production_batch_id": "SD-PROD-BATCH-001"
          },
          "reporting_dashboard": {
                "target_mt": 5000,
                "accepted_mt": 4785,
                "produced_mt": 4920,
                "blocker_count": 3,
                "report_run_id": "SD-REPORT-001",
                "kpi_snapshot_id": "SD-KPI-001"
          },
          "regulatory_compliance": {
                "rule_id": "SD-REG-RULE-001",
                "source_id": "SD-REG-SOURCE-001",
                "assessment_id": "SD-REG-ASSESS-001",
                "legal_signoff": false,
                "assessment_status": "simulation_unverified"
          },
          "workflow_audit_notifications": {
                "workflow_id": "SD-WORKFLOW-001",
                "audit_event_id": "SD-AUDIT-EVT-001",
                "notification_id": "SD-NOTIFY-001",
                "approval_event_id": "SD-APPROVAL-EVT-001"
          }
    });
    const backtestCases: any[] = [{"id":"SD-CASE-001","name":"SD-CASE-001 | Full module backtest","faults":[],"expected":"complete"},{"id":"SD-CASE-002","name":"SD-CASE-002 | Full module backtest","faults":["PM_NOT_APPOINTED"],"expected":"blocked"},{"id":"SD-CASE-003","name":"SD-CASE-003 | Full module backtest","faults":["BUYER_MAPPING_MISSING"],"expected":"blocked"},{"id":"SD-CASE-004","name":"SD-CASE-004 | Full module backtest","faults":["SUPPLY_CAPACITY_SHORTAGE"],"expected":"blocked"},{"id":"SD-CASE-005","name":"SD-CASE-005 | Full module backtest","faults":["QUALITY_HOLD"],"expected":"blocked"},{"id":"SD-CASE-006","name":"SD-CASE-006 | Full module backtest","faults":["INVENTORY_SHORTAGE"],"expected":"incomplete"},{"id":"SD-CASE-007","name":"SD-CASE-007 | Full module backtest","faults":["PORT_UNVERIFIED"],"expected":"blocked"},{"id":"SD-CASE-008","name":"SD-CASE-008 | Full module backtest","faults":["AIS_UNAVAILABLE"],"expected":"incomplete"},{"id":"SD-CASE-009","name":"SD-CASE-009 | Full module backtest","faults":["LOADING_QUANTITY_MISMATCH"],"expected":"conflict"},{"id":"SD-CASE-010","name":"SD-CASE-010 | Full module backtest","faults":["DOCUMENT_GAP"],"expected":"incomplete"},{"id":"SD-CASE-011","name":"SD-CASE-011 | Full module backtest","faults":["REGULATORY_UNVERIFIED"],"expected":"blocked"},{"id":"SD-CASE-012","name":"SD-CASE-012 | Full module backtest","faults":["FX_VARIANCE"],"expected":"review"},{"id":"SD-CASE-013","name":"SD-CASE-013 | Full module backtest","faults":["JOURNAL_UNBALANCED"],"expected":"blocked"},{"id":"SD-CASE-014","name":"SD-CASE-014 | Full module backtest","faults":["DOCUMENT_STORAGE_MISSING"],"expected":"incomplete"},{"id":"SD-CASE-015","name":"SD-CASE-015 | Full module backtest","faults":["SETTLEMENT_PENDING"],"expected":"incomplete"},{"id":"SD-CASE-016","name":"SD-CASE-016 | Full module backtest","faults":["CROSS_PROJECT_REFERENCE"],"expected":"blocked"},{"id":"SD-CASE-017","name":"SD-CASE-017 | Full module backtest","faults":["IDEMPOTENCY_CONFLICT"],"expected":"conflict"},{"id":"SD-CASE-018","name":"SD-CASE-018 | Full module backtest","faults":["ROLE_SCOPE_VIOLATION"],"expected":"blocked"},{"id":"SD-CASE-019","name":"SD-CASE-019 | Full module backtest","faults":["NEGATIVE_QUANTITY"],"expected":"blocked"},{"id":"SD-CASE-020","name":"SD-CASE-020 | Full module backtest","faults":["DOWNSTREAM_REVALIDATION_REQUIRED"],"expected":"incomplete"}];
    const sd = mapSd176ScenarioToManualTrial({
      scenario_code:"SD-176-ALL-MODULES",
      project_id:"d0000000-0000-4000-8000-000000000002",
      simulation_only:true,
      scenario_status:"simulation",
      assumptions:{
        simulation_only:true,
        operational_approval:false,
        safety_guards:{
          no_payment_execution:true,
          no_real_auth_identity:true,
          no_live_provider_claims:true,
          no_operational_approval:true,
          no_real_document_claims:true,
        },
        module_coverage:Object.keys(sourceModuleData),
        backtest_cases:backtestCases,
        module_data:sourceModuleData,
      },
    });
    expect(backtestCases.map(({id, faults, expected}) => ({id, faults, expected}))).toEqual(
      SD176_BACKTEST_CASES.map(({id, faults, expected}) => ({id, faults, expected})),
    );
    const sdBacktest = runSd176Backtest(sd.moduleData, backtestCases);
    expect(sdBacktest.summary).toEqual({ total: 20, passed: 20, failed: 0 });
    expect(Object.keys(sd.moduleData)).toHaveLength(23);
    expect(sd.moduleData.procurement.purchase_order_id).toBe("SD-PO-001");
    expect(sd.moduleData.production.actual_mt).toBe(4920);
    expect(sd.moduleData.maritime_ais.provider_state).toBe("unavailable_simulated");
    expect(sd.moduleData.storage_evidence.sha256_verified).toBe(false);
    expect(sd.transport.plannedMt).toBe(4800);
    expect(sd.shipment.allocatedMt).toBe(sd.loading.acceptedMt);
    expect(sd.shipment.shippedMt).toBe(sd.loading.acceptedMt);
    expect(sd.accounting.debit).toBe(sd.accounting.credit);

    const admin = await login("admin");
    const post = (path: string, body: any) => request(path, auth(admin, { method: "POST", body: JSON.stringify(body) }));
    const profile = await request(`/api/v1/projects/${sd.projectId}/operating-profile`, auth(admin, {
      method: "PUT",
      body: JSON.stringify({ originPksId: sd.supplier.pksId, destinationPortId: sd.port.portId, productCode: "SD-PKE", targetQuantityMt: sd.supplier.capacityMt }),
    }));
    expect(profile.status).toBe(200);

    const inventory = await login("inventory_controller");
    const lot = await request("/api/v1/inventory-lots", auth(inventory, {
      method: "POST",
      body: JSON.stringify({ projectId: sd.projectId, lotCode: sd.inventory.lotId, quantityMt: sd.inventory.availableMt }),
    }));
    expect(lot.status, JSON.stringify(lot.body)).toBe(201);
    expect(lot.body.inventoryLot.quantity_mt).toBe(sd.inventory.availableMt);

    const shippingAgent = await login("shipping_agent");
    const shipment = await request("/api/v1/shipments", auth(shippingAgent, {
      method: "POST",
      body: JSON.stringify({ projectId: sd.projectId, shipmentCode: sd.shipment.shipmentId, quantityMt: sd.shipment.shippedMt, unit: "MT" }),
    }));
    expect(shipment.status, JSON.stringify(shipment.body)).toBe(201);
    const allocation = await request("/api/v1/shipment-allocations", auth(inventory, {
      method: "POST",
      body: JSON.stringify({ projectId: sd.projectId, lotId: lot.body.inventoryLot.id, shipmentId: shipment.body.shipment.id, quantityMt: sd.shipment.allocatedMt }),
    }));
    expect(allocation.status, JSON.stringify(allocation.body)).toBe(201);
    expect(allocation.body.shipmentAllocation.quantity_mt).toBe(sd.loading.acceptedMt);

    const fxRate = await post("/api/v1/fx-rates", { currencyCode: "USD", rate: sd.fx.rate });
    expect(fxRate.status).toBe(201);
    const fxExposure = await post("/api/v1/fx-exposure", { projectId: sd.projectId, currencyCode: "USD", amount: sd.fx.exposureAmount });
    expect(fxExposure.status).toBe(201);

    const entry = await request("/api/v1/journal-entries", auth(admin, {
      method: "POST",
      body: JSON.stringify({ projectId: sd.projectId, description: "SD-176 balanced synthetic journal", reference: sd.accounting.reference, currencyCode: "IDR" }),
    }));
    expect(entry.status).toBe(201);
    const debit = await request(`/api/v1/journal-entries/${entry.body.journalEntry.id}/lines`, auth(admin, {
      method: "POST", body: JSON.stringify({ accountCode: "1100", debit: sd.accounting.debit, credit: 0, memo: "SD-176 debit" }),
    }));
    const credit = await request(`/api/v1/journal-entries/${entry.body.journalEntry.id}/lines`, auth(admin, {
      method: "POST", body: JSON.stringify({ accountCode: "4100", debit: 0, credit: sd.accounting.credit, memo: "SD-176 credit" }),
    }));
    expect(debit.status).toBe(201);
    expect(credit.status).toBe(201);
    const posted = await request(`/api/v1/journal-entries/${entry.body.journalEntry.id}/post`, auth(admin, { method: "POST", body: "{}" }));
    expect(posted.status).toBe(200);
    expect(posted.body.journalEntry.status).toBe("posted");

    const requirement = await post("/api/v1/project-export-document-requirements", {
      projectId: sd.projectId, documentCode: "SD-COA-001", documentName: "SD Synthetic Certificate of Analysis",
    });
    expect(requirement.status).toBe(201);
    const document = await post("/api/v1/project-export-documents", {
      projectId: sd.projectId, projectRequirementId: requirement.body.projectExportDocumentRequirement.id, fileName: sd.documents.fileName,
    });
    expect(document.status).toBe(201);
    expect(document.body.projectExportDocument.binary_transfer_status).toBe("not_uploaded_demo");

    const source = await post("/api/v1/regulatory-sources", {
      title: sd.regulatory.sourceId, countryCode: "CN", sourceUrl: "https://example.invalid/SD-REG-SOURCE-001",
    });
    expect(source.status).toBe(201);
    expect(source.body.regulatorySource.verification_status).toBe("pending_review");
    const compliance = await post("/api/v1/compliance-check", { projectId: sd.projectId });
    expect(compliance.status).toBe(200);
    expect(compliance.body.complianceResult.compliant).toBe(null);

    const workflow = await post("/api/v1/workflows", {
      projectId: sd.projectId, name: sd.workflow.id, steps: [{ name: "SD-176 PM review" }, { name: "SD-176 independent checker" }],
    });
    expect(workflow.status).toBe(201);
    expect(workflow.body.workflow.status).toBe("draft");

    // Explicitly assert the Manual Trial boundary: metadata only, no binary upload or payment execution.
    const binary = await request("/api/v1/storage/presigned-upload", auth(admin, {
      method: "POST", body: JSON.stringify({ projectId: sd.projectId, filename: sd.documents.fileName }),
    }));
    expect(binary.status).toBe(501);
    const payment = await request("/api/v1/payment-instructions", auth(admin, {
      method: "POST", body: JSON.stringify({ projectId: sd.projectId, amount: 1 }),
    }));
    expect(payment.status).toBe(503);
    expect(payment.body.code).toBe("PAYMENT_UNAVAILABLE");
  });


  it("serves scoped Admin Control Center and PM progress summaries without inventing accepted quantity", async () => {
    const platformAdmin=await login("platform_admin");
    const portfolio=await request("/api/v1/admin/portfolio-summary",auth(platformAdmin));
    expect(portfolio.status).toBe(200);
    expect(portfolio.body.projects).toHaveLength(1);
    expect(portfolio.body.workItems.length).toBeGreaterThan(0);
    expect(portfolio.body.projectProgress[0].target).toMatchObject({
      status:"verified",
      targetQuantity:250,
      actualQuantity:125,
      remainingQuantity:125,
      progressPercent:50,
    });
    expect(portfolio.body.projectProgress[0].blockers.blocked).toBeGreaterThan(0);
    expect(portfolio.body.portfolio).toMatchObject({activeProjects:1,contractVolume:250,contractVolumeUnit:"MT"});

    const tower=await request("/api/v1/admin/p17-control-tower",auth(platformAdmin));
    expect(tower.status).toBe(200);
    expect(tower.body.projects).toHaveLength(1);
    expect(tower.body.unconfiguredDomains).toContain("loading");

    const buyer=await login("buyer");
    const forbidden=await request("/api/v1/admin/portfolio-summary",auth(buyer));
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.code).toBe("DEMO_PLATFORM_ADMIN_REQUIRED");

    const pm=await login("pm");
    const progress=await request("/api/v1/projects/DEMO-PROJECT-0001/progress-summary",auth(pm));
    expect(progress.status).toBe(200);
    expect(progress.body.target.status).toBe("verified");
    expect(progress.body.target.actualQuantity).toBe(125);
    expect(progress.body.target.progressPercent).toBe(50);
    expect(progress.body.scheduleBaseline.status).toBe("unconfigured");
  });

  it("limits Funder portal to active explicitly shared completed SD reports and supports revocation", async () => {
    const admin=await login("pm");
    const shareList=await request("/api/v1/projects/DEMO-PROJECT-0001/funder/report-shares",auth(admin));
    expect(shareList.status).toBe(200);
    expect(shareList.body.shares).toHaveLength(1);
    expect(shareList.body.shares[0]).toMatchObject({
      id:"SD-FUNDER-SHARE-001",
      report_run_id:"SD-REPORT-RUN-001",
      revoked_at:null,
    });

    const funder=await login("funder");
    const reports=await request("/api/v1/funder/shared-reports?projectId=DEMO-PROJECT-0001",auth(funder));
    expect(reports.status).toBe(200);
    expect(reports.body.reports).toHaveLength(1);
    expect(reports.body.reports[0]).toMatchObject({
      id:"SD-REPORT-RUN-001",
      templateId:"SD-EXPORT-READINESS",
      fileReference:"SD-REPORTS/SD-PROJECT-001/SD-REPORT-001.json",
      reportPayload:{scenario:"SD-176-ALL-MODULES",targetQuantityMt:250,acceptedQuantityMt:125,progressPercent:50,simulationOnly:true,financeDetailsExcluded:true},
    });

    const buyer=await login("buyer");
    const denied=await request("/api/v1/funder/shared-reports?projectId=DEMO-PROJECT-0001",auth(buyer));
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe("DEMO_PERMISSION_REQUIRED");

    const duplicate=await request("/api/v1/projects/DEMO-PROJECT-0001/funder/report-shares",auth(admin,{
      method:"POST",
      body:JSON.stringify({reportRunId:"SD-REPORT-RUN-001",funderUserId:shareList.body.shares[0].funder_user_id}),
    }));
    expect(duplicate.status).toBe(200);
    expect(duplicate.body.replay).toBe(true);

    const revoke=await request("/api/v1/projects/DEMO-PROJECT-0001/funder/report-shares/SD-FUNDER-SHARE-001/revoke",auth(admin,{
      method:"PATCH",body:JSON.stringify({reason:"SD test revocation"}),
    }));
    expect(revoke.status).toBe(200);
    expect(revoke.body.share.revoked_at).toBeTruthy();

    const after=await request("/api/v1/funder/shared-reports?projectId=DEMO-PROJECT-0001",auth(funder));
    expect(after.status).toBe(200);
    expect(after.body.reports).toHaveLength(0);
  });

  it("refuses to share an incomplete report artifact with a Funder", async () => {
    const admin=await login("pm");
    getDemoState().reportRuns[0].status="draft";
    const result=await request("/api/v1/projects/DEMO-PROJECT-0001/funder/report-shares",auth(admin,{
      method:"POST",
      body:JSON.stringify({reportRunId:"SD-REPORT-RUN-001",funderUserId:getDemoState().users.funder.id}),
    }));
    expect(result.status).toBe(409);
    expect(result.body.code).toBe("DEMO_REPORT_NOT_SHAREABLE");
  });

});