import{describe,it,expect}from"vitest";
import { permissionsForProject, resolveProjectRouteId } from "../../frontend/src/project-context";import{readFileSync}from"node:fs";import{join}from"node:path";
const read=(p:string)=>readFileSync(join(process.cwd(),p),"utf8");
describe("Phase L role-dashboard source coverage and truthful readiness",()=>{
 const dashboard=read("frontend/src/RoleDashboardPage.tsx");
 const dashboardCss=read("frontend/src/RoleDashboardPage.css");
 const app=read("frontend/src/App.tsx");
 const pm360=read("frontend/src/PMProject360.tsx");
 const adminControl=read("frontend/src/AdminControlCenter.tsx");
 const uxFoundation=read("frontend/src/UXFoundation.tsx");
 const adminPeople=read("frontend/src/AdminPeopleWorkCenter.tsx");
 const fieldCapture=read("frontend/src/FieldCapturePage.tsx");
 it("loads its dashboard source domains from explicit API endpoints",()=>{
  for(const endpoint of ["/projects","/reports/portfolio","/work-items","/contracts?projectId=","/contract-programs?projectId=","/warehouse-receipts?projectId=","/inventory-lots?projectId=","/truck-trips?projectId=","/shipment-allocations?projectId=","/documents","/document-requirements","/ap-invoices?projectId=","/ar-invoices?projectId=","/cash-advances?projectId=","/journal-entries?projectId=","/reports/project/"])expect(dashboard).toContain(endpoint);
 });

 it("clears prior Project data and ignores stale responses after scope changes or overlapping refreshes",()=>{
  expect(dashboard).toContain("const loadGeneration = useRef(0)");
  expect(dashboard).toContain("const requestGeneration = ++loadGeneration.current");
  expect(dashboard).toContain("setState({ data: {}, loading: true, errors: [] })");
  expect(dashboard).toContain("if (requestGeneration !== loadGeneration.current) return;");
 });

 it("does not turn missing task payload into zero counts or an empty-task assertion",()=>{
  expect(dashboard).toContain("const workItemRows: RecordData[] | null = Array.isArray");
  expect(dashboard).toContain("sourceFailed('workItems') || !workItemRows ? '—'");
  expect(dashboard).toContain("workItemRows?.length === 0");
  expect(dashboard).toContain("Antrean belum tersedia karena payload sumber belum terverifikasi.");
 });

 it("only loads dashboard metrics when their destination workspace is accessible",()=>{
  for(const pair of [
   "can('project.tasks.view') && hasPageAccess('my-work'",
   "can('contract.view') && hasPageAccess('contracts'",
   "can('inventory.view') && hasPageAccess('warehouse'",
   "can('warehouse.view') && hasPageAccess('warehouse'",
   "can('logistics.view') && hasPageAccess('operations'",
   "can('shipping.view') && hasPageAccess('shipment-allocations'",
   "can('documents.view') && hasPageAccess('compliance'",
   "can('finance.view') && hasPageAccess('finance'",
   "can('accounting.view') && hasPageAccess('journal-entries'",
   "(can('reports.view') || can('report.view')) && hasPageAccess('reports'",
  ]) expect(dashboard).toContain(pair);
 });

 it("Admin Control Tower renders missing nested metrics as unknown rather than zero",()=>{
  for(const field of ["shipment_count","planned_quantity","loading_operations","voyage_count","pending_nominations","actual_port_calls","approved_documents","overdue_work_items","open_exceptions"]) expect(dashboard).toContain(`?.${field}??'—'`);
 });

 it("Admin Control Center groups portfolio attention without treating missing sources as healthy",()=>{
  expect(adminControl).toContain("const projectKnown = Array.isArray(projects)");
  expect(adminControl).toContain("value={projectKnown ? projectRows.length : '—'}");
  expect(adminControl).toContain("const statusKnown = projectKnown");
  expect(adminControl).toContain("volumeKnown");
  expect(adminControl).toContain("state={activeProjects !== '—' ? 'available' : 'unknown'}");
  expect(adminControl).toContain("state={volume !== '—' ? 'available' : 'unknown'}");
  expect(adminControl).toContain("!projectKnown ? <UXStateBadge");
  expect(adminControl).toContain("const canOpen = (page: string) => allowedPages.includes(page)");
  expect(adminControl).toContain("canOpen('access') && <Link");
  expect(adminControl).toContain("canOpen('projects') && <Link");
  expect(adminControl).toContain("canOpen('my-work') && typeof t.project_id === 'string'");
  expect(adminControl).toContain("Tinjau tugas →");
  expect(adminControl).toContain("Identitas Project/tugas belum lengkap");
  expect(adminControl).toContain("onOpenTask(String(t.project_id), String(t.id))");
  expect(dashboard).toContain("onOpenTask={onOpenTask}");
  expect(app).toContain("onOpenTask={(taskProjectId: string, workItemId: string) =>");
  expect(adminControl).toContain("canOpen('reports') && <Link");
  expect(adminControl).toContain("canOpenProjectDetail && selectedProjectId === String(p.id) ? <Link");
  expect(adminControl).toContain("['open', 'acknowledged', 'in_progress', 'blocked', 'submitted']");
  expect(adminControl).toContain("t.assignee_name || (t.assignee_user_id ? 'PIC terdaftar' : 'Belum ada penanggung jawab')");
  expect(read("src/index.ts")).toContain("COALESCE(NULLIF(u.name,''),u.email) AS assignee_name");
  expect(read("src/index.ts")).toContain("LEFT JOIN public.users u ON u.id=wi.assignee_user_id");
  expect(adminControl).toContain("Perlu tindakan");
  expect(adminControl).toContain("Progress proyek");
  expect(adminControl).toContain("Daftar proyek");
  expect(app).toContain("allowedPages={visiblePageKeys(activeUser || {})} canOpenProjectDetail={hasPageAccess('project-detail', activeUser || {})}");
 });

 it("Executive Overview clears prior source data and never presents missing project/trip/task payloads as zero",()=>{
  expect(app).toContain("setData(null)");
  expect(app).toContain("const projectRowsVerified = Array.isArray(projects.data?.projects)");
  expect(app).toContain("const projectTargetsVerified = projectRowsVerified");
  expect(app).toContain("const tripRowsVerified = Boolean(projectId && canViewLogistics) && Array.isArray(trips.data?.truckTrips)");
  expect(app).toContain("Boolean(projectId && canViewLogistics) && Array.isArray(trips.data?.truckTrips)");
  expect(app).toContain("Promise.resolve({})");
  expect(app).not.toContain("Promise.resolve({ truckTrips: [] })");
  expect(app).not.toContain("Promise.resolve({ contracts: [] })");
  expect(app).toContain("const visibleTripCount = tripRowsVerified ? tripRows.length : null");
  expect(app).toContain("const countText = (rows: AnyRecord[] | null) => rows === null ? '—'");
  expect(app).toContain('taskRows === null ? "—"');
  expect(app).toContain("Project source terverifikasi mengembalikan nol record");
  expect(app).toContain("r.target_quantity !== null && r.target_quantity !== undefined ? number(r.target_quantity) : '—'");
  expect(app).toContain("Tracking source terverifikasi mengembalikan nol event");
  expect(app).toContain("Payload task belum terverifikasi; angka 0 tidak ditampilkan.");
 });
 it("keeps source failures and missing payloads unknown instead of zero",()=>{
  expect(dashboard).toContain("sourceFailed");
  expect(dashboard).toContain("hasOwnProperty.call(data, key)");
  expect(dashboard).toContain("Array.isArray(rows) ? fmt(rows.length) : '—'");
  expect(dashboard).toContain("!Array.isArray((data.apInvoices as RecordData)?.apInvoices)");
  expect(dashboard).toContain("!Array.isArray((data.contracts as RecordData)?.contracts)");
  expect(dashboard).toContain("? '—' : fmt");
  expect(dashboard).toContain("errors.push");
  expect(dashboard).toContain("state.errors");
 });
 it("explicitly marks unintegrated critical operational stages",()=>{
  for(const label of ["Production, packing & quality","Port & loading","Official customs / permit status","Quantity / document reconciliation","Field mobile capture & offline sync"])expect(dashboard).toContain(label);
  expect(dashboard).toContain("Draft lokal");
  expect(dashboard).toContain("GPS, foto bukti, assignment cache dan IndexedDB offline draft tersedia");
  expect(dashboard).toContain("authenticated server upload/sync, checksum, idempotent submission dan maker-checker review sudah diimplementasikan");
  expect(dashboard).toContain("UAT mobile, offline recovery, conflict handling dan validasi multi-role Neon runtime masih perlu dibuktikan");
  expect(dashboard).toContain("barcode dan signature digital belum tersedia");
  expect(dashboard).toContain("not_integrated");
  expect(dashboard).toContain("hasPageAccess('field', activeUser as WorkspaceAccessUser)");
  expect(dashboard).toContain("hasPageAccess('port-network', activeUser as WorkspaceAccessUser)");
  expect(dashboard).toContain("hasPageAccess('maritime-operations', activeUser as WorkspaceAccessUser)");
  expect(dashboard).toContain("hasPageAccess('shipment-allocations', activeUser as WorkspaceAccessUser)");
  expect(dashboard).toContain("hasPageAccess('p1-workflows', activeUser as WorkspaceAccessUser) ? '/p1-workflows' : '/operations'");
  expect(dashboard).toContain("hasPageAccess('maritime-operations', activeUser as WorkspaceAccessUser) ? '/maritime-operations' : '/port-network'");
  expect(dashboard).toContain("hasPageAccess('finance', activeUser as WorkspaceAccessUser) ? '/finance' : '/journal-entries'");
  expect(dashboard).toContain("belum terintegrasi");
  expect(dashboard).toContain("belum tersedia");
 });

 it("PM Control Tower loads the appointed PM portfolio without requiring a selected Project role",()=>{
  expect(dashboard).toContain("['pmAppointment', '/pm/appointment/me'");
  expect(dashboard).toContain("['pmPortfolio', '/pm/portfolio'");
  expect(dashboard).toContain("const pmAppointmentActive =");
  expect(dashboard).toContain("data-testid=\"pm-portfolio-control-tower\"");
  expect(dashboard).toContain("Portfolio Project Saya");
  expect(dashboard).toContain("typeof x.target?.status === 'string'");
  expect(dashboard).toContain("['workItems','blocked','overdue','unassigned'].every");
  expect(dashboard).toContain("pmPortfolioRows.every");
  expect(dashboard).toContain("Blocker summary belum terverifikasi");
  expect(dashboard).toContain("Schedule health tetap tidak dinilai tanpa baseline bertanggal");
  expect(dashboard).toContain("roles.includes('pm') || pmAppointmentActive");
 });
 it("PM Project 360 never displays unverified source payloads as zero evidence or confirmed empty",()=>{
  expect(pm360).toContain("const sourceVerified = (key:string)");
  expect(pm360).toContain("sources[key].payloadValid!==false");
  expect(pm360).toContain("s.payloadValid===false||!Array.isArray(s.rows)");
  expect(app).toContain("payloadValid:Array.isArray(contracts.data?.contracts)");
  expect(app).toContain("payloadValid:Array.isArray(programs.data?.contractPrograms)");
  expect(app).toContain("payloadValid:Array.isArray(tasks.data?.workItems)");
  expect(app).toContain("payloadValid:Array.isArray(inventory.data?.inventoryLots)");
  expect(app).toContain("payloadValid:Array.isArray(trips.data?.truckTrips)");
  expect(app).toContain("payloadValid:Array.isArray(documents.data?.documents)");
  expect(app).toContain("payloadValid:Array.isArray(requirements.data?.documentRequirements)");
  expect(app).toContain("payloadValid:Array.isArray(supply.data?.participations)");
  expect(pm360).toContain("const safeSourceCount = (key:string, rows:Row[]) => sourceVerified(key) ? rows.length : '—'");
  expect(pm360).toContain("const taskCount=safeSourceCount('tasks',tasks)");
  expect(pm360).toContain("const blockersVerified = Boolean(progressSummary?.blockers)");
  expect(pm360).toContain("const blockedOverdueCount = blockersVerified");
  expect(pm360).toContain("Blocker payload belum terverifikasi");
  expect(pm360).toContain("const documentCount=");
  expect(pm360).toContain("const evidenceVerifiedEmpty = evidenceSummary.every(x=>x.count===0)");
  expect(pm360).toContain("if(!s||s.loading||s.error||s.authorized===false) return 'unknown'");
  expect(pm360).toContain("if(s.payloadValid===false||!Array.isArray(s.rows)) return 'unknown'");
  expect(pm360).toContain("if(s.available===false) return 'unavailable'");
  expect(pm360).toContain("sourceVerified('tasks') ? tasks.filter");
 });
 it("PM Project 360 never treats record counts as approval/readiness and links role workspaces",()=>{
  expect(pm360).toContain("Record existence is evidence of data, not proof of stage approval or readiness");
  expect(pm360).toContain("Status disimpulkan hanya dari source yang diketahui");
  expect(pm360).toContain("status approval tidak diinferensikan");
  expect(pm360).toContain("CrossProcessDependencyPanel");
  expect(pm360).toContain("KnowledgeReviewQueuePanel");
  expect(pm360).toContain("Workspace access not granted");
  expect(pm360).toContain("onOpenWorkspace(stage.link)");
  expect(pm360).toContain("onClick={event => { if (onOpenWorkspace)");
  expect(app).toContain("onSelectProjectContext={(nextProjectId: string) => setProjectId(nextProjectId)}");
  expect(app).toContain("if (id) onSelectProjectContext?.(id); navigate(path);");
 });
 it("declares known integration gaps for production, quality, port/loading, customs, reconciliation and field sync",()=>{
  const gaps=[
   "Production Batch","Packing Batch","QC Sample","Lab Result","QA Release",
   "Vessel/Port Call","Loading Plan","survey","laytime","AIS provider rights/freshness",
   "PEB/NPE","Lartas/permit","COO/e-SKA","bank transfer execution di luar scope Finance PKE","reconciliation",
   "barcode","offline draft","sync conflict","signature",
  ];
  for(const gap of gaps)expect(dashboard+pm360).toContain(gap);
 });
 it("keeps Admin project-progress and blocker summaries unknown until every required numeric field is verified",()=>{
  expect(adminControl).toContain("const isFiniteValue =");
  expect(adminControl).toContain("const isCountValue = (value: unknown) => isFiniteValue(value) && Number.isInteger(Number(value)) && Number(value) >= 0;");
  expect(adminControl).toContain("[target.targetQuantity, target.actualQuantity, target.remainingQuantity, target.progressPercent].every(isFiniteValue)");
  expect(adminControl).toContain("const blockersVerified = blockers != null && ['workItems', 'blocked', 'overdue', 'unassigned'].every");
  expect(adminControl).toContain("Ringkasan blocker belum terverifikasi");
  expect(adminControl).toContain("{verified && width !== null ? <div className=\"ux-project-progress-track\" role=\"progressbar\"");
  expect(adminControl).not.toContain("aria-valuenow={verified ? width : 0}");
  expect(adminControl).not.toContain("Number(item.blockers?.blocked || 0)");
  expect(adminControl).not.toContain("Number(item.blockers?.overdue || 0)");
  expect(adminControl).not.toContain("Number(item.blockers?.unassigned || 0)");
 });

 it("does not show My Work queue metrics as zero while its API is loading or failed",()=>{
  expect(app).toContain("const rowsKnown = !tasks.loading && !tasks.error && Array.isArray(tasks.data?.workItems)");
  expect(app).toContain('value={rowsKnown ? number(rows.length, 0) : "—"}');
  expect(app).toContain('value={rowsKnown ? number(rows.filter(task => task.is_overdue).length, 0) : "—"}');
  expect(app).toContain('value={rowsKnown ? number(rows.filter(task => task.status === "blocked").length, 0) : "—"}');
  expect(app).toContain('value={rowsKnown ? number(rows.filter(task => task.status === "submitted").length, 0) : "—"}');
 });

 it("renders malformed or missing freshness timestamps as unavailable, not Invalid Date",()=>{
  expect(uxFoundation).toContain("const parsed = value ? new Date(value) : null");
  expect(uxFoundation).toContain("Number.isFinite(parsed.getTime())");
  expect(uxFoundation).toContain("<time dateTime={value || undefined}>");
  expect(uxFoundation).toContain(": 'tidak tersedia'");
  expect(uxFoundation).toContain('aria-hidden="true"');
 });

 it("keeps People & Work Admin metrics unknown when directory or portfolio source is incomplete",()=>{
  expect(adminPeople).toContain("const [directoryLoaded, setDirectoryLoaded] = useState(false)");
  expect(adminPeople).toContain("const [portfolioLoaded, setPortfolioLoaded] = useState(false)");
  expect(adminPeople).toContain("setDirectoryLoaded(Array.isArray(directory.users))");
  expect(adminPeople).toContain("setPortfolioLoaded(Array.isArray(summary?.projects) && Array.isArray(summary?.workItems))");
  expect(adminPeople).toContain("const directoryKnown = !loading && !error && directoryLoaded");
  expect(adminPeople).toContain("const portfolioKnown = !loading && !error && portfolioLoaded");
  expect(adminPeople).toContain("Directory belum mengembalikan daftar pengguna yang valid");
  expect(adminPeople).toContain("Portfolio belum mengembalikan daftar proyek dan pekerjaan yang valid");
  expect(adminPeople).toContain("{directoryKnown ? activePeople : \"—\"}");
  expect(adminPeople).toContain("{portfolioKnown ? activeProjects : \"—\"}");
  expect(adminPeople).toContain("{portfolioKnown ? workItems.length : \"—\"}");
  expect(adminPeople).toContain("{portfolioKnown ? attention : \"—\"}");
  expect(adminPeople).toContain("Ringkasan pekerjaan belum dapat diverifikasi");
 });

 it("renders malformed Admin profile dates as an em dash rather than throwing Invalid Date",()=>{
  expect(adminPeople).toContain("const parsed = new Date(String(value))");
  expect(adminPeople).toContain("Number.isFinite(parsed.getTime())");
  expect(adminPeople).toContain(': "—";');
 });

 it("keeps PM portfolio progress, counts, and blocker totals unknown when the portfolio source is not verified",()=>{
  expect(dashboard).toContain("const pmPortfolioKnown = !state.loading && !sourceFailed('pmPortfolio') && Array.isArray((data.pmPortfolio as RecordData | undefined)?.projects)");
  expect(dashboard).toContain("target.targetQuantity, target.actualQuantity, target.remainingQuantity, target.progressPercent");
  expect(dashboard).toContain("dashboard-progress-unknown");
  expect(dashboard).toContain("typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')");
  expect(dashboardCss).toContain(".role-dashboard-home .dashboard-progress-unknown");
  expect(dashboard).toContain("aria-valuenow={percent}");
  expect(dashboard).not.toContain("aria-valuenow={verified ? width : 0}");
  expect(dashboard).toContain("!pmPortfolioKnown ? '—'");
  expect(dashboard).toContain("Portfolio belum dapat diverifikasi");
  expect(dashboard).toContain("Summary lengkap");
  expect(dashboard).toContain("['workItems','blocked','overdue','unassigned'].every");
 });

 it("uses unknown-safe numeric formatters for role dashboard and PM Project 360 values",()=>{
  expect(dashboard).toContain("const fmt = (value: unknown) => safeFormatNumber(value, 0)");
  expect(dashboard).toContain("safeDateTime(task.due_at)");
  expect(pm360).toContain("import { finiteNumber, formatNumber as safeFormatNumber } from './formatters';");
  expect(pm360).toContain("const targetQuantity = finiteNumber(target?.targetQuantity)");
  expect(pm360).toContain("const quantityVerified = target?.status === 'verified'");
  expect(pm360).toContain("aria-valuenow={progressWidth}");
  expect(pm360).not.toContain("Number(progressSummary.target.progressPercent)||0");
  expect(adminControl).toContain("safeFormatNumber(target.targetQuantity, 2)");
  expect(adminControl).toContain("const activeProjects = isCountValue(activeProjectsSource) ? Number(activeProjectsSource) : '—'");
  expect(adminControl).toContain("isFiniteValue(p.target_quantity)");
  expect(adminControl).toContain("safeFormatNumber(p.target_quantity, 2)");
  expect(adminControl).toContain("safeDateTime(t.due_at)");
  expect(adminControl).toContain("isFiniteValue(target.targetQuantity)");
 });

 it("formats Field Capture cache, server receipt and local draft timestamps without Invalid Date",()=>{
  expect(fieldCapture).toContain("import { formatDateTime as safeDateTime } from './formatters';");
  for(const value of ["taskCacheAt","s.captured_at","s.server_received_at","s.last_review_at","d.capturedAt","d.gpsCapturedAt","d.serverReceivedAt"]){
   expect(fieldCapture).toContain("safeDateTime("+value+")");
  }
  expect(fieldCapture).not.toContain("new Date(taskCacheAt).toLocaleString()");
  expect(fieldCapture).not.toContain("new Date(d.capturedAt).toLocaleString()");
 });

 it("preserves Project context for every PM Project 360 next-action checklist link",()=>{
   for(const [path,label] of [["/contracts","Review →"],["/my-work","Work queue →"],["/operations","Operations →"],["/compliance","Compliance →"]]){
    const link=pm360.slice(pm360.indexOf('to="'+path+'"'));
    expect(link.slice(0,350)).toContain("onClick");
    expect(link.slice(0,350)).toContain("onOpenWorkspace");
    expect(link.slice(0,350)).toContain('onOpenWorkspace("'+path+'")');
    expect(link.slice(0,350)).toContain(label);
   }
   expect(app).toContain("if (id) onSelectProjectContext?.(id); navigate(path);");
  });



 it("binds page-local Finance and Journal permissions to the exact active Project",()=>{
  expect(permissionsForProject({projectId:"project-A",permissions:["finance.create","accounting.create",7]},"project-A")).toEqual(["finance.create","accounting.create"]);
  expect(permissionsForProject({projectId:"project-B",permissions:["finance.create"]},"project-A")).toEqual([]);
  expect(permissionsForProject({permissions:["finance.create"]},"project-A")).toEqual([]);
  expect(permissionsForProject({projectId:"project-A",permissions:"finance.create"},"project-A")).toEqual([]);
  expect(permissionsForProject({projectId:"project-A",permissions:["finance.create"]},"")).toEqual([]);
  expect(app).toContain("permissionsForProject(projectAccess.data, projectId)");
  expect(app).toContain("<FinancePage projectId={activeProjectId}");
  expect(app).toContain("<JournalEntriesPage projectId={activeProjectId}");
  expect(app).not.toContain("const projectPermissions = projectAccess.data?.permissions || [];");
 });

 it("uses the route Project ID as the authoritative context before permission and workspace rendering",()=>{
  expect(resolveProjectRouteId("/projects/project-A")).toBe("project-A");
  expect(resolveProjectRouteId("/projects/project-A/edit")).toBe("project-A");
  expect(resolveProjectRouteId("/projects/create")).toBeNull();
  expect(resolveProjectRouteId("/projects")).toBeNull();
  expect(resolveProjectRouteId("/projects/%E0%A4%A")).toBe("");
  expect(app).toContain("const routeProjectId = resolveProjectRouteId(location.pathname)");
  expect(app).toContain("const activeProjectId = routeProjectId === null ? projectId : routeProjectId");
  expect(app).toContain("get(`/projects/${encodeURIComponent(activeProjectId)}/my-permissions`)");
  expect(app).toContain("selectedProjectId: activeProjectId");
  expect(app).toContain("projectPermissions: permissionsForProject(projectAccess.data, activeProjectId)");
  expect(app).toContain("if (routeProjectId !== null && routeProjectId !== projectId) setProjectId(routeProjectId)");
  expect(app).toContain("<ProjectPicker value={activeProjectId}");
 });

});
