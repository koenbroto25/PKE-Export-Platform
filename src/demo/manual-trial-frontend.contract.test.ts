import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source=(path:string)=>readFileSync(resolve(process.cwd(),path),"utf8");

describe("Manual Trial frontend isolation contract",()=>{
  it("requires explicit opt-in and loopback hostname for simulation auth",()=>{
    const auth=source("frontend/src/auth-client.ts");
    expect(auth).toContain("VITE_PKE_MANUAL_TRIAL_MODE === 'true'");
    expect(auth).toContain("LOOPBACK_HOSTS.has(window.location.hostname)");
    expect(auth).toContain("pke.manual-trial.session");
    expect(auth).toContain("MANUAL_TRIAL_REQUESTED");
  });
  it("uses dedicated demo login/logout and never requests Neon Auth in trial mode",()=>{
    const auth=source("frontend/src/auth-client.ts");
    expect(auth).toContain("/demo/login");
    expect(auth).toContain("/demo/logout");
    expect(auth).toContain("Manual Trial Mode hanya boleh berjalan");
    expect(auth).toContain("Neon Auth Admin tidak tersedia dalam Manual Trial Mode");
  });
  it("separates simulation Project context from real workspace storage and exposes role picker",()=>{
    const app=source("frontend/src/App.tsx");
    expect(app).toContain("pke.manual-trial.projectId");
    expect(app).toContain("Manual Trial Mode");
    expect(app).toContain("demoRole");
    expect(app).toContain("authClient.signIn.manualTrial(demoRole)");
    expect(app).toContain("manual-trial-account-directory");
    expect(app).toContain("Daftar username seluruh akun trial (43 persona)");
    expect(app).toContain("Password default:");
    expect(app).toContain("tidak diperlukan");
    expect(app).toContain("SIMULATION ONLY");
    expect(app).toContain("Ganti Persona");
    expect(app).toContain("Reset Simulasi");
    expect(app).toContain("post('/demo/reset', {})");
  });
  it("binds frontend dev server to loopback",()=>{
    const vite=source("frontend/vite.config.ts");
    expect(vite).toContain("host: '127.0.0.1'");
    expect(vite).toContain("const manualTrial = env.VITE_PKE_MANUAL_TRIAL_MODE === 'true'");
    expect(vite).toContain("const apiTarget = manualTrial ? manualTrialTarget");
    expect(vite).toContain("parsed.hostname === '127.0.0.1'");
    const launcher=source("scripts/START_PKE_MANUAL_TRIAL.ps1");
    expect(launcher).toContain("PKE_MANUAL_TRIAL_API_ORIGIN='http://127.0.0.1:$ApiPort'");
  });
  it("does not expose unsupported account and membership mutation actions in manual trial",()=>{
    const app=source("frontend/src/App.tsx");
    expect(app).toContain("manualTrialRequested ? <span className=\"muted\">Unavailable in simulation</span>");
    expect(app).toContain("canManageMemberships && !manualTrialRequested");
    expect(app).toContain("canManageProjectRoles && !manualTrialRequested");
    expect(app).toContain("Neon Auth provisioning tidak tersedia dalam Manual Trial Mode.");
  });
  it("provides a scoped synthetic transporter trip/checkpoint workflow in Manual Trial",()=>{
    const app=source("frontend/src/App.tsx");
    const routes=source("src/demo/routes.ts");
    const store=source("src/demo/store.ts");
    const component=app.slice(app.indexOf("function TransporterWorkspacePage("),app.indexOf("\nfunction WarehouseWorkspacePage("));
    expect(component).toContain("SIMULATION ONLY");
    expect(component).toContain("truck-trips?projectId=");
    expect(component).toContain("post('/tracking-events'");
    expect(component).toContain("checkpoint_verified");
    expect(routes).toContain('app.get("/api/v1/truck-trips"');
    expect(routes).toContain('app.post("/api/v1/tracking-events"');
    expect(routes).toContain("trip.transporter_user_id===user.id");
    expect(routes).toContain("trip.driver_user_id===user.id");
    expect(routes).toContain("Only an independent Checker persona may verify a checkpoint");
    expect(routes).toContain("Only the assigned Warehouse persona may record receipt");
    expect(routes).toContain("DEMO_RECEIPT_IDEMPOTENCY_CONFLICT");
    expect(routes).toContain("variancePercent<=1");
    expect(store).toContain("SD-TRIP-001");
    expect(store).toContain("trackingEvents: any[]");
  });
  it("enables synthetic Field Capture in Manual Trial while disabling device and private-storage access",()=>{
    const app=source("frontend/src/App.tsx");
    const field=source("frontend/src/FieldCapturePage.tsx");
    const demo=source("src/demo/routes.ts");
    expect(app).toContain('<FieldCapturePage projectId={projectId} activeUser={workspaceUser} manualTrialMode={manualTrialRequested}');
    expect(field).toContain('SIMULATION ONLY · Capture sintetis disimpan pada server-memory Manual Trial');
    expect(field).toContain('if(manualTrialMode){onNotice');
    expect(field).toContain('disabled={manualTrialMode}');
    expect(demo).toContain('/api/v1/projects/:projectId/field-captures/sync');
    expect(demo).toContain('reviewDecision==="accepted"');
    expect(demo).toContain('/api/v1/buyer/shipments');
    expect(demo).toContain('Maker-checker: reviewer must differ from submitter.');
  });
  it("maps every canonical role to a dashboard profile and validates role links",()=>{
    const catalogue=source("src/role-catalogue.ts");
    const dashboard=source("frontend/src/RoleDashboardPage.tsx");
    const roleCodes=[...catalogue.matchAll(/role\("([^"]+)"/g)].map(m=>m[1]);
    const metaSection=dashboard.slice(dashboard.indexOf("const ROLE_META"),dashboard.indexOf("const ROLE_META")+30000);
    const metaCodes=[...metaSection.matchAll(/^\s{2}([a-z_]+): \{/gm)].map(m=>m[1]);
    expect(metaCodes.sort()).toEqual(roleCodes.sort());
    const linkTargets=[...metaSection.matchAll(/to: '([^']+)'/g)].map(m=>m[1]);
    const knownRoutes=new Set(["/","/projects","/access","/my-work","/contracts","/operations","/port-network","/maritime-operations","/pks-sites","/warehouse","/compliance","/finance","/reports","/cash-advances","/buyer","/supplier","/field","/p1-workflows","/shipment-allocations","/journal-entries","/payment-instructions","/transporter","/funder"]);
    expect(linkTargets.filter(target=>!knownRoutes.has(target))).toEqual([]);
  });
  it("keeps user-facing PM Project creation appointment-first and commercial-basis driven",()=>{
    const app=source("frontend/src/App.tsx");
    expect(app).toContain("Project dibuat oleh PM dari kesepakatan Buyer atau kontrak.");
    expect(app).toContain("post('/pm/projects'");
    expect(app).toContain("Project baru dari Buyer agreement/contract");
    expect(app).toContain("basisType");
    expect(app).toContain("buyerId");
    expect(app).toContain("contractReference");
    expect(app).toContain("appointment.data?.canCreateProject === true");
  });
  it("shows synthetic PM candidates and appointed personas only in isolated Manual Trial",()=>{
    const app=source("frontend/src/App.tsx");
    expect(app).toContain("manualTrialRequested?(users.data?.users||[]).filter((u:AnyRecord)=>(u.isActive??u.is_active)===true)");
    expect(app).toContain("get('/admin/pm-candidates')");
    expect(app).toContain("candidate_state==='ready_for_appointment'");
    expect(app).toContain("(appointment.isActive ?? appointment.is_active) !== false");
    expect(app).toContain("appointment.is_active === true && !!appointment.neon_auth_user_id");
    expect(app).toContain("appointment.user_id ?? appointment.pm_user_id ?? ''");
    expect(app).toContain("globallyAppointedPmRows.map((appointment: AnyRecord)");
    expect(app).toContain('manualTrialRequested ? "Persona PM simulasi" : "Akun PM"');
    expect(app).toContain("Keep the page-level project selector aligned with the global Project Context");
  });
  it("uses Access-local Project selection without navigating away from the PM assignment page",()=>{
    const browser=source("scripts/manual-trial-browser-acceptance.mjs");
    expect(browser).toContain("await platformAdminPage.goto(frontUrl+\"/access\");");
    expect(browser).toContain("await platformAdminPage.getByLabel(\"Pilih proyek\").selectOption(\"DEMO-PROJECT-0001\");");
    expect(browser).not.toContain("await selectProject(platformAdminPage);");
  });
  it("uses external Buyer grants and Project-scoped Supplier/Funder context correctly",()=>{
    const browser=source("scripts/manual-trial-browser-acceptance.mjs");
    const partnerLoop=browser.slice(browser.indexOf("for(const partner of ["),browser.indexOf("for(const partner of [")+1400);
    expect(partnerLoop).toContain("await login(participantPage,partner.role);");
    expect(partnerLoop).toContain("if(partner.role!==\"buyer\") await selectProject(participantPage);");
    expect(partnerLoop).toContain("await participantPage.getByRole(\"link\",{name:partner.portal,exact:true}).click();");
  });
  it("uses the globally appointed and project-assigned PM persona for PM task review",()=>{
    const browser=source("scripts/manual-trial-browser-acceptance.mjs");
    expect(browser).toContain("await login(participantPage,\"pm_secondary\");\n await selectProject(participantPage);\n await participantPage.locator(\".role-dashboard\").waitFor({state:\"visible\",timeout:20000});");
    expect(browser).toContain('await participantPage.goto(frontUrl+"/projects/DEMO-PROJECT-0001");');
    expect(browser).toContain('getByText("Verified quantity & delivery blockers",{exact:true})');
    expect(browser).toContain('getByText("50%",{exact:true})');
    expect(browser).not.toContain("await login(participantPage,\"pm\");\n await selectProject(participantPage);\n await participantPage.goto(frontUrl+\"/my-work\");");
  });
  it("canonicalizes PM-secondary and Warehouse persona aliases in Training Center UI/API",()=>{
    const app=source("frontend/src/App.tsx");
    const routes=source("src/demo/routes.ts");
    expect(app).toContain("activeUser?.role==='pm_secondary'?'pm'");
    expect(app).toContain("activeUser?.role==='warehouse'?'warehouse_manager'");
    expect(routes).toContain('user?.role==="pm_secondary"?"pm":user?.role==="warehouse"?"warehouse_manager":user?.role');
    expect(routes).toContain("step.roleCodes.includes(trainingRoleCode)");
  });
  it("keeps the Trainer session active across partner training and verifies final-logout reset",()=>{
    const app=source("frontend/src/App.tsx");
    const browser=source("scripts/manual-trial-browser-acceptance.mjs");
    expect(app).toContain("logout sesi terakhir akan mereset seluruh simulasi");
    expect(browser).toContain("const trainerPage=await browser.newPage()");
    expect(browser).toContain('await assertMobileDashboard(pmAppointmentPage,"PM");');
    expect(browser).toContain("pageState=\"+JSON.stringify(pageState)");
    expect(browser).toContain("buyerTrialPageDiagnostics");
    expect(browser).toContain('await platformAdminPage.getByRole("heading",{name:"Buyer Project Overview"}).waitFor({timeout:15000});');
    expect(browser).toContain('await platformAdminPage.goto(frontUrl+"/");');
    expect(browser).toContain('await platformAdminPage.locator(".role-dashboard").waitFor({state:"visible",timeout:20000});');



    expect(browser).toContain("await signOut(trainerPage)");
    expect(browser).toContain('getByText("Belum ada training run",{exact:true})');
    expect(browser).toContain('login(trainerPage,"admin",true)');
    expect(browser).toContain('Buyer portal');
    expect(browser).toContain('Supplier portal');
    expect(browser).toContain('Funder read-only');
    expect(browser).toContain('login(participantPage,"transporter")');
    expect(browser).toContain('login(participantPage,"driver")');
    expect(browser).toContain('login(participantPage,"checker")');
    expect(browser).toContain('login(participantPage,"warehouse_officer")');
    expect(browser).toContain('Penerimaan sintetis tercatat dan sesuai toleransi kuantitas.');
  });
  it("keeps Buyer Trial in a separate tab and refreshes only verified shared milestones",()=>{
    const app=source("frontend/src/App.tsx");
    const browser=source("scripts/manual-trial-browser-acceptance.mjs");
    const buyer=app.slice(app.indexOf("function BuyerWorkspacePage("),app.indexOf("\nfunction SupplierWorkspacePage("));
    expect(buyer).toContain("window.open(url.toString(), '_blank')");
    expect(buyer).toContain("activeUser?.platformAdmin === true");
    expect(buyer).toContain("activeUser?.isAdmin !== true && activeUser?.platformAdmin !== true");
    expect(app).toContain("authClient.signIn.manualTrial('buyer')");
    expect(app).toContain("buyerTrialLaunchRequested");
    expect(buyer).toContain("await authClient.signOut(); window.close();");
    expect(buyer).toContain("MODE SIMULASI — BUYER");
    expect(buyer).toContain("window.setInterval");
    expect(buyer).toContain("15000");
    expect(buyer).toContain("window.addEventListener('focus',onFocus)");
    expect(buyer).toContain("m.status==='verified'");
    expect(buyer).toContain("unreviewed submissions are never shown as confirmed progress");
    expect(buyer).toContain("accessGranted===false");
    const permissions=source("frontend/src/role-permissions.ts");
    expect(permissions).toContain("user.manualTrialMode === true && (user.role === 'buyer' || user.isAdmin === true || user.platformAdmin === true)");
    expect(permissions).toContain("if (pageKey === 'supplier' && user.manualTrialMode === true && user.role === 'supplier') return true;");
    expect(browser).toContain('await platformAdminPage.locator(".profile-meta").getByText("Platform Admin",{exact:true}).waitFor({state:"visible",timeout:30000});');
    expect(browser).toContain('navState="+JSON.stringify(navState)');
    expect(browser).toContain('const participantPartnerToggle=participantPage.getByRole("button",{name:/MITRA/});');
    expect(browser).toContain('if(await participantPartnerToggle.getAttribute("aria-expanded")!=="true") await participantPartnerToggle.click();');
    expect(browser).toContain('const localDraftDisclosure=participantPage.locator(".ux-disclosure").filter({hasText:"Draft lokal"});');




    expect(permissions).toContain("if (pageKey === 'transporter') return ['dispatch.view','record_truck_trips','verify_checkpoints','warehouse.view','warehouse.receipt.create'].some(permission => permissions.has(permission));");
  });
  it("auto-opens the Field Capture draft disclosure when recovery is required",()=>{
    const field=source("frontend/src/FieldCapturePage.tsx");
    const browser=source("scripts/manual-trial-browser-acceptance.mjs");
    expect(field).toContain("defaultOpen={drafts.some(d => d.status === 'failed' || d.status === 'conflict')}");
    expect(browser).toContain('if(!await localDraftDisclosure.evaluate(element=>element.open)) fail("Failed local draft disclosure did not auto-open");');
    expect(browser).toContain('await recoveredDraft.waitFor({state:"visible",timeout:15000});');
    expect(browser).toContain('if(!await localDraftDisclosure.evaluate(element=>element.open)) await localDraftDisclosure.locator("summary").click();');


  });
  it("provides manual-trial identity and permission adapters",()=>{
    const routes=source("src/demo/routes.ts");
    expect(routes).toContain("/api/v1/pm/appointment/me");
    expect(routes).toContain("/api/v1/projects/:id/my-permissions");
    expect(routes).toContain("/api/v1/buyer/shipments");
  });
  it("exposes the independent Accounting Checker persona in Manual Trial login", () => {
    const app=source("frontend/src/App.tsx");
    expect(app).toContain('value="accounting_checker"');
  });
  it("keeps workspace Back inside the app and makes navigation keyboard/touch accessible",()=>{
    const app=source("frontend/src/App.tsx");
    const css=source("frontend/src/styles.css");
    const workCss=source("frontend/src/work-oriented-ux.css");
    const browser=source("scripts/manual-trial-browser-acceptance.mjs");
    expect(app).toContain('if (typeof window.history.state?.idx === "number" && window.history.state.idx > 0) navigate(-1); else navigate("/");');
    expect(app).toContain('aria-label="Kembali ke halaman sebelumnya"');
    expect(app).toContain('role="group" aria-label="Navigasi halaman"');
    expect(app).toContain('aria-label="Kembali ke beranda dashboard"');
    expect(css).toContain(".workspace-nav-button{width:40px;height:40px;min-width:40px");
    expect(css).toContain(".workspace-nav-button,.mobile-menu{width:44px;height:44px;min-width:44px}");
    expect(workCss).toContain("@media(max-width:650px){.workspace-nav-button{width:44px;height:44px;min-width:44px;min-height:44px}");
    expect(css).toContain("button:focus-visible,a:focus-visible,summary:focus-visible");
    expect(css).toContain(".nav-group-toggle{min-height:44px}");
    expect(css).toContain(".nav-link{min-height:44px}");
    expect(browser).toContain('await platformAdminPage.goto(frontUrl+"/contracts");');
    expect(browser).toContain('await platformAdminPage.waitForURL(url=>url.pathname==="/",{timeout:15000});');
    expect(browser).toContain('if(navBounds.length!==2||navBounds.some(box=>box.width<44||box.height<44||box.left < -1||box.right>width+1))fail(label+" Back/Home controls must be visible 44px touch targets at "+width+"px:');
    expect(browser).toContain("for(const width of [320,360,375,390,414])");
    expect(browser).toContain("tablet dashboard has horizontal overflow at 768px");
    expect(browser).toContain("desktop dashboard has horizontal overflow at 1280px");
    expect(browser).toContain("Back control is not reachable with visible keyboard focus");
  });

});