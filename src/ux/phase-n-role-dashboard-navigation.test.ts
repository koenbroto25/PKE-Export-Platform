import{describe,it,expect}from"vitest";import{readFileSync}from"node:fs";import{join}from"node:path";
const read=(p:string)=>readFileSync(join(process.cwd(),p),"utf8");
describe("Phase N role-dashboard navigation route coverage",()=>{
 const roleDashboard=read("frontend/src/RoleDashboardPage.tsx");
 const app=read("frontend/src/App.tsx");
 const styles=read("frontend/src/styles.css");
 const dashboardCss=read("frontend/src/RoleDashboardPage.css");
 const browserAcceptance=read("scripts/manual-trial-browser-acceptance.mjs");
 const rolePermissions=read("frontend/src/role-permissions.ts");
 it("every role dashboard link resolves to an app route or navigation item",()=>{
  const links=[...roleDashboard.matchAll(/to:\s*['"]([^'"]+)['"]/g)].map(m=>m[1]);
  const unique=[...new Set(links)];
  const missing=unique.filter(path=>!app.includes(`to: '${path}'`)&&!app.includes(`path="${path}"`)&&!app.includes(`path='${path}'`));
  expect(missing).toEqual([]);
  const roleLinkMap=read("frontend/src/RoleDashboardPage.tsx");
  const unmapped=unique.filter(path=>!roleLinkMap.includes(`\x27${path}\x27:`));
  expect(unmapped).toEqual([]);
  expect(unique.length).toBeGreaterThan(15);
 });
 it("dashboard links include work queues and all major export-process workspaces",()=>{
  for(const path of ["/my-work","/contracts","/pks-sites","/operations","/warehouse","/shipment-allocations","/port-network","/maritime-operations","/compliance","/finance","/reports"])expect(roleDashboard).toContain(`to: '${path}'`);
 });
 it("links do not bypass selected Project permission gates",()=>{
  expect(app).toContain("hasPageAccess");
  expect(app).toContain("visiblePageKeys");
  expect(app).toContain("allowedPages");
  expect(app).toContain("function RoleGuard");
  expect(app).toContain("const allowed = allowedKeys.some(key => hasPageAccess(key, activeUser));");
  expect(app).toContain("if (!allowed) return <div className=\"panel\">");
  expect(roleDashboard).toContain("role.links.filter");
  expect(roleDashboard).toContain("hasPageAccess(pageKey, activeUser as WorkspaceAccessUser)");
  expect(roleDashboard).toContain("ROLE_LINK_PAGE_KEYS");
  expect(roleDashboard).toContain("hasPageAccess('project-configuration', activeUser as WorkspaceAccessUser)");
  expect(roleDashboard).toContain("hasPageAccess('my-work', activeUser as WorkspaceAccessUser)");
  expect(roleDashboard).toContain("hasPageAccess('maritime-operations', activeUser as WorkspaceAccessUser)");
  expect(roleDashboard).toContain("hasPageAccess('finance', activeUser as WorkspaceAccessUser)");
  expect(roleDashboard).toContain("UX-03 · PROJECT MANAGER COCKPIT");
  expect(read("frontend/src/AdminControlCenter.tsx")).toContain('to="#p17-admin-export-control-tower"');
  expect(read("frontend/src/AdminControlCenter.tsx")).toContain("Admin Export Control Tower");
  expect(roleDashboard).toContain('id="p17-admin-export-control-tower"');
  expect(roleDashboard).toContain("hasPageAccess('project-members', activeUser as WorkspaceAccessUser)");
  expect(roleDashboard).toContain("hasPageAccess('project-roles', activeUser as WorkspaceAccessUser)");
  expect(roleDashboard).toContain("Permission tidak tersedia");
  expect(roleDashboard).toContain("Workspace links disembunyikan karena permission belum tersedia.");
  expect(roleDashboard).toContain("item.status === 'permission' || !hasPageAccess(ROLE_LINK_PAGE_KEYS[item.href], activeUser as WorkspaceAccessUser)");
  expect(roleDashboard).toContain("Field mobile capture & offline sync");
  expect(roleDashboard).toContain("href: '/field'");
  for (const role of ["pks_site_manager","production_manager","packing_supervisor","qc_officer","qa_manager","laboratory_officer","hse_officer","warehouse_manager","warehouse_officer","transport_manager","dispatcher","transporter","checker","driver","master_of_loading","loading_supervisor","loading_operator","terminal_representative","shipping_agent","marine_surveyor"]) { const roleLine = roleDashboard.split("\n").find(line => line.trim().startsWith(role + ":")); expect(roleLine).toContain("to: '/field'"); }
 });
 it("provides keyboard focus and visible disabled workspace affordances",()=>{
  expect(dashboardCss).toContain("a:focus-visible");
  expect(dashboardCss).toContain(".ux-priority-grid > div");
  expect(dashboardCss).toContain("outline:3px solid");
 });
 it("provides a semantic mobile navigation landmark and closes the drawer after navigation",()=>{
  expect(app).toContain('<nav className="sidebar-navigation" id="workspace-navigation" aria-label="Navigasi utama">');
  expect(app).toContain('aria-controls="workspace-navigation" aria-expanded={mobileOpen}');
  expect(app).toContain('onClick={() => setMobileOpen(false)} className={({ isActive })');
  expect(app).toContain('aria-label="Tutup menu" aria-controls="workspace-navigation"');
 });

 it("checks responsive dashboard layout and shortcut hit targets for every seeded role persona",()=>{
  expect(browserAcceptance).toContain("async function assertRoleDashboardResponsive(page,label)");
  expect(browserAcceptance).toContain("const widths=[320,360,375,390,414,768,1280]");
  expect(browserAcceptance).toContain("await assertRoleDashboardResponsive(participantPage,\"Role \"+persona.personaKey)");
  expect(browserAcceptance).toContain("box.width<44||box.height<44");
  expect(browserAcceptance).toContain("state.scrollWidth>width+1");
 });
 it("provides a first-focus skip link to the workspace main landmark",()=>{
  expect(app).toContain('<a className="skip-to-content" href="#main-content">Lewati navigasi dan ke konten</a>');
  expect(app).toContain('<main className="main-area" id="main-content" tabIndex={-1}>');
  expect(app).toContain('className="skip-to-content"');
  expect(styles).toContain(".skip-to-content:focus-visible");
  expect(styles).toContain("opacity: 0");
  expect(styles).toContain("opacity: 1");
  expect(styles).toContain("pointer-events: none");
  expect(browserAcceptance).toContain('page.keyboard.press("Tab")');
  expect(browserAcceptance).toContain('document.activeElement?.id==="main-content"');
  expect(browserAcceptance).toContain('document.activeElement?.matches(":focus-visible")===true');
  expect(browserAcceptance).toContain('skipState.visible');
 });
 it("checks mobile drawer expansion, semantic navigation and automatic close in the browser",()=>{
  expect(browserAcceptance).toContain('getByRole("button",{name:"Buka menu"})');
  expect(browserAcceptance).toContain('getAttribute("aria-expanded")!=="false"');
  expect(browserAcceptance).toContain('getByRole("navigation",{name:"Navigasi utama"})');
  expect(browserAcceptance).toContain('getByRole("link",{name:/Ringkasan/})');
  expect(browserAcceptance).toContain('const originalUrl=page.url()');
  expect(browserAcceptance).toContain('await page.goto(originalUrl)');
  expect(browserAcceptance).toContain('await page.locator(".role-dashboard").waitFor({state:"visible",timeout:20000})');
  expect(browserAcceptance).toContain('drawer did not close after selecting a route');
  expect(browserAcceptance).toContain('menuBounds.width<44||menuBounds.height<44');
  expect(app).toContain('const mobileDrawerWasOpen = useRef(false)');
  expect(app).toContain('sidebar.inert = mobileViewport.matches && !mobileOpen');
  expect(app).toContain('window.addEventListener("resize", syncDrawerInertState, { passive: true })');
  expect(app).toContain('window.removeEventListener("resize", syncDrawerInertState)');
  expect(app).toContain('document.querySelector<HTMLElement>(".sidebar.sidebar-open")');
  expect(app).toContain('if (event.key === "Escape")');
  expect(app).toContain('event.key !== "Tab"');
  expect(app).toContain('const mobileTrigger = document.querySelector<HTMLElement>(".mobile-menu")');
  expect(app).toContain('window.getComputedStyle(mobileTrigger).display !== "none"');
  expect(app).toContain('document.querySelector<HTMLElement>(".sidebar .nav-active")');
  expect(app).toContain('const mobileViewport = window.matchMedia("(max-width: 820px)")');
  expect(app).toContain('mobileViewport.addEventListener("change", closeDrawerOnDesktopResize)');
  expect(app).toContain('document.querySelector<HTMLElement>(".sidebar .nav-active")');
  expect(styles).toContain('visibility:hidden;transition:transform .22s ease;width:275px');
  expect(styles).toContain('.sidebar{transform:translateX(-100%);visibility:hidden;transition:transform .22s ease;width:275px}');
  expect(styles).toContain('.sidebar-open{transform:translateX(0);visibility:visible}');
  expect(browserAcceptance).toContain('initialDrawerFocus.label!=="Tutup menu"');
  expect(browserAcceptance).toContain('Shift+Tab must remain trapped inside the open navigation drawer');
  expect(browserAcceptance).toContain('Tab from the last drawer control must wrap to the close control');
  expect(browserAcceptance).toContain('Escape must close the mobile drawer and restore focus to its trigger');
  expect(browserAcceptance).toContain('closed mobile navigation must be hidden and inert, and must reject programmatic focus');
  expect(browserAcceptance).toContain('focusStayedOutside:!element.contains(document.activeElement)');
  expect(browserAcceptance).toContain('document.querySelector(".sidebar")?.inert===false');
  expect(browserAcceptance).toContain('widening the viewport must close the mobile drawer and restore focus to the visible active navigation');
 });
 it("labels the Project selector for assistive technology and does not advertise an inert profile dropdown",()=>{
  expect(app).toContain('<select aria-label="Konteks Project"');
  expect(app).toContain('className="top-user" aria-label={"Pengguna aktif: "');
  expect(app).not.toContain('<div className="top-user"><div className="avatar avatar-small">');
 });

});


describe("UX-02 People & Work route visibility matches Platform Admin scope",()=>{
 const app=read("frontend/src/App.tsx");
 const styles=read("frontend/src/styles.css");
 const rolePermissions=read("frontend/src/role-permissions.ts");
 const browserAcceptance=read("scripts/manual-trial-browser-acceptance.mjs");
 it("uses a dedicated platform-only page key for People & Work",()=>{
  expect(app).toContain("{ to: '/people-work', key: 'people-work', label: 'People & Work'");
  expect(app).toContain('<Route path="/people-work" element={<RoleGuard allowedKeys={[\'people-work\']}');
  expect(app).toContain('<Route path="/access" element={<RoleGuard allowedKeys={[\'access\']}');
  expect(rolePermissions).toContain("if (pageKey === 'people-work') return user.platformAdmin === true;");
  expect(read("frontend/src/RoleDashboardPage.tsx")).toContain("'/people-work':'people-work'");
  const dashboardSource = read("frontend/src/RoleDashboardPage.tsx");
  const quote = String.fromCharCode(39);
  expect(dashboardSource).toContain("label: " + quote + "People" + quote);
  expect(dashboardSource).toContain("to: " + quote + "/people-work" + quote);
  expect(dashboardSource).toContain("page: " + quote + "people-work" + quote);
  expect(read("frontend/src/RoleDashboardPage.tsx")).not.toContain("'/people-work':'access'");
  expect(rolePermissions).toContain("'notifications', 'access', 'people-work', 'buyer'");
 });
 it("keeps PM task reason and action controls touch-usable at tablet widths",()=>{
  expect(styles).toContain("@media(max-width:820px){\n .work-queue-task-card .form-actions{justify-content:stretch;align-items:stretch}");
  expect(styles).toContain(".work-queue-task-card .form-actions button{min-height:44px;flex:1 1 auto}");
  expect(styles).toContain(".work-queue-task-card .form-field input{min-height:44px}");
 });
 it("provides keyboard-visible Project scope focus, 44px selector target, and global reduced-motion behavior",()=>{
  expect(styles).toContain(".project-picker{min-height:44px}");
  expect(styles).toContain(".project-picker select:focus-visible{outline:3px solid #3c8ca0;outline-offset:3px;border-radius:4px}");
  expect(styles).toContain("@media(prefers-reduced-motion:reduce)");
  expect(styles).toContain("animation-duration:.01ms!important");
  expect(styles).toContain("transition-duration:.01ms!important");
  expect(browserAcceptance).toContain("Project selector must be keyboard reachable with a visible focus ring");
  expect(browserAcceptance).toContain("Project selector must retain a 44px minimum touch target");
  expect(browserAcceptance).toContain('page.emulateMedia({reducedMotion:"reduce"})');
  expect(browserAcceptance).toContain("reduced-motion preference must suppress loader animation and control transitions");
 });
 it("provides explicit accessible name and visible keyboard focus for global select controls",()=>{
  expect(app).toContain('aria-label="Keluar dari akun"');
  expect(styles).toContain("select:focus-visible{outline:3px solid #3c8ca0;outline-offset:2px;border-radius:6px}");
 });
 it("gives icon-only allocation and refresh controls accessible names",()=>{
  expect(app).toContain('aria-label="Tutup form alokasi pengiriman"');
  expect(app).toContain('aria-label="Muat ulang permohonan cash advance"');
  expect(app).toContain('aria-label="Muat ulang kewajiban biaya"');
 });
 it("wraps the app header on narrow phones while preserving 44px navigation controls",()=>{
  expect(styles).toContain("@media(max-width:400px)");
  expect(styles).toContain(".topbar{");
  expect(styles).toContain("flex-wrap:wrap");
  expect(styles).toContain(".topbar-left,.topbar-actions{");
  expect(styles).toContain(".breadcrumb strong{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}");
  expect(styles).toContain(".project-picker select{width:110px;min-width:0;max-width:110px;text-overflow:ellipsis}");
  expect(styles).toContain(".workspace-nav-button,.mobile-menu{width:44px;height:44px;min-width:44px}");
 });

 it("announces workspace toast feedback with polite status and assertive error semantics",()=>{
  expect(app).toContain('role={notice.kind === \'error\' ? \'alert\' : \'status\'}');
  expect(app).toContain('aria-live={notice.kind === \'error\' ? \'assertive\' : \'polite\'}');
  expect(app).toContain('aria-atomic="true"');
  expect(app).toContain('<span aria-hidden="true">{notice.kind ===');
  expect(app).toContain('type="button" onClick={() => setNotice(null)} aria-label="Tutup notifikasi"');
 });

 it("checks Project Admin Access direct-route denial before selecting a Project",()=>{
  expect(browserAcceptance).toContain('await assertDirectRouteDenied(participantPage,"/access","Project Admin without selected Project")');
  expect(browserAcceptance).toContain('if(await accessLink.isVisible())fail("Project-scoped Access & Role appeared without a selected Project")');
  expect(browserAcceptance).toContain('await projectPicker.selectOption("")');
  expect(browserAcceptance).toContain('participantPage.once("dialog",dialog=>dialog.accept())');
  expect(browserAcceptance).toContain('await selectProject(participantPage)');
 });

});


describe("Notification summary truthful loading and failure state",()=>{
 const app=read("frontend/src/App.tsx");
 it("does not display an unread count of zero before the notification source is verified",()=>{
  expect(app).toContain("const unreadCount = notifications.data?.unreadCount;");
  expect(app).toContain("notifications.loading || Boolean(notifications.error) || typeof unreadCount !== 'number'");
  expect(app).toContain("const unreadCountLabel =");
  expect(app).toContain('<Metric label="Belum dibaca" value={unreadCountLabel}');
  expect(app).not.toContain('value={number(notifications.data?.unreadCount || 0, 0)}');
 });
});
