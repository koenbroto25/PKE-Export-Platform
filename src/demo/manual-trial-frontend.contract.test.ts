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
    expect(app).toContain("Daftar username seluruh akun trial (42 persona)");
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
  it("shows an explicit unavailable boundary for the transporter portal in Manual Trial",()=>{
    const app=source("frontend/src/App.tsx");
    const component=app.slice(app.indexOf("function TransporterWorkspacePage("),app.indexOf("\nfunction WarehouseWorkspacePage("));
    const trialBranch=component.slice(0,component.indexOf("\n  return <>",component.indexOf("if (manualTrialRequested) return")+1));
    expect(trialBranch).toContain("if (manualTrialRequested) return");
    expect(trialBranch).toContain("Workflow transporter belum disimulasikan");
    expect(trialBranch).toContain("bukan berarti tidak ada trip operasional");
    expect(trialBranch).not.toContain("Tidak ada tugas");
    expect(trialBranch).not.toContain("Tidak ada checkpoint");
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
    expect(browser).toContain("await signOut(trainerPage)");
    expect(browser).toContain('getByText("Belum ada training run",{exact:true})');
    expect(browser).toContain('login(trainerPage,"admin",true)');
    expect(browser).toContain('Buyer portal');
    expect(browser).toContain('Supplier portal');
    expect(browser).toContain('Funder read-only');
  });
  it("keeps Buyer Trial in a separate tab and refreshes only verified shared milestones",()=>{
    const app=source("frontend/src/App.tsx");
    const buyer=app.slice(app.indexOf("function BuyerWorkspacePage("),app.indexOf("\nfunction SupplierWorkspacePage("));
    expect(buyer).toContain("window.open(url.toString(), '_blank')");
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
    expect(permissions).toContain("user.manualTrialMode === true && (user.isAdmin === true || user.platformAdmin === true)");
  });
  it("provides manual-trial identity and permission adapters",()=>{
    const routes=source("src/demo/routes.ts");
    expect(routes).toContain("/api/v1/pm/appointment/me");
    expect(routes).toContain("/api/v1/projects/:id/my-permissions");
    expect(routes).toContain("/api/v1/buyer/shipments");
  });
});
