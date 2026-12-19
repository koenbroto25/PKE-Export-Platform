import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const root = process.cwd();
const migration = fs.readFileSync(path.join(root, "migrations/049_project_work_item_task_engine.sql"), "utf8");
const inventoryMigration = fs.readFileSync(path.join(root, "migrations/050_inventory_holds_legacy_schema_alignment.sql"), "utf8");
const notificationMigration = fs.readFileSync(path.join(root, "migrations/051_task_notification_recipient_rls_helper.sql"), "utf8");
const api = fs.readFileSync(path.join(root, "src/index.ts"), "utf8");
const ui = fs.readFileSync(path.join(root, "frontend/src/App.tsx"), "utf8");
const roles = fs.readFileSync(path.join(root, "src/role-catalogue.ts"), "utf8");
const schema = fs.readFileSync(path.join(root, "src/schema.ts"), "utf8");
const runner = fs.readFileSync(path.join(root, "scripts/migrate.mjs"), "utf8");
const demoRoutes = fs.readFileSync(path.join(root, "src/demo/routes.ts"), "utf8");
const adminWorkCenter = fs.readFileSync(path.join(root, "frontend/src/AdminPeopleWorkCenter.tsx"), "utf8");
const workQueueStyles = fs.readFileSync(path.join(root, "frontend/src/styles.css"), "utf8");
const adminWorkStyles = fs.readFileSync(path.join(root, "frontend/src/AdminPeopleWorkCenter.css"), "utf8");
const browserAcceptance = fs.readFileSync(path.join(root, "scripts/manual-trial-browser-acceptance.mjs"), "utf8");
const integrationAcceptance = fs.readFileSync(path.join(root, "src/integration/acceptance-api-smoke.test.ts"), "utf8");
const acceptanceRunner = fs.readFileSync(path.join(root, "scripts/test-db/run-acceptance.mjs"), "utf8");
const notificationBaseMigration = fs.readFileSync(path.join(root, "migrations/022_persistent_user_notifications.sql"), "utf8");

describe("Project work item task engine contract", () => {
  it("creates Project-scoped work items and append-only events under forced RLS", () => {
    expect(migration).toContain("CREATE TABLE IF NOT EXISTS public.project_work_items");
    expect(migration).toContain("CREATE TABLE IF NOT EXISTS public.project_work_item_events");
    expect(migration).toContain("ALTER TABLE public.project_work_items FORCE ROW LEVEL SECURITY");
    expect(migration).toContain("ALTER TABLE public.project_work_item_events FORCE ROW LEVEL SECURITY");
    expect(migration).toContain("REVOKE DELETE ON public.project_work_items FROM app_runtime_secure");
    expect(migration).toContain("REVOKE UPDATE, DELETE ON public.project_work_item_events FROM app_runtime_secure");
  });

  it("limits Project-wide task governance permissions to the PM role template", () => {
    for (const permission of ["project.tasks.view","project.tasks.create","project.tasks.assign","project.tasks.update","project.tasks.resolve","project.tasks.escalate"]) {
      expect(migration).toContain(permission);
      expect(roles).toContain(permission);
    }
    expect(migration).toContain("WHERE pr.role_code = 'pm'");
  });

  it("allows task visibility only to PM, explicit assignee or active assigned role", () => {
    expect(migration).toContain("public.pke_has_project_permission(project_id, 'project.tasks.view')");
    expect(migration).toContain("assignee_user_id = public.pke_current_user_id()");
    expect(migration).toContain("public.pke_user_has_active_project_role(project_id, owner_role_code)");
    expect(migration).toContain("(assignee_user_id IS NULL OR assignee_user_id = public.pke_current_user_id())");
  });

  it("requires an active Project role and matching assignee when creating or reassigning work", () => {
    expect(api).toContain('app.post("/api/v1/projects/:projectId/work-items"');
    expect(api).toContain('requireProjectPermission(req, res, projectId, "project.tasks.create")');
    expect(api).toContain("ROLE_HAS_NO_ACTIVE_ASSIGNEE");
    expect(api).toContain("ASSIGNEE_ROLE_MISMATCH");
    expect(api).toContain("ownerRoleCode and reassignment reason are required.");
    expect(api).toContain('app.patch("/api/v1/projects/:projectId/work-items/:id"');
  });

  it("enforces acknowledgement, start, block, submit, resolve, close and escalation transitions", () => {
    for (const state of ["acknowledged","in_progress","blocked","submitted","resolved","closed","escalated","reopened","cancelled","commented"]) {
      expect(migration).toContain("'" + state + "'");
      expect(api).toContain('"' + state + '"');
    }
    expect(api).toContain("Only submitted tasks can be resolved by PM.");
    expect(api).toContain("Operational status transitions must be performed by the assigned active role/user.");
    expect(ui).toContain("const isTaskOwner = (task: AnyRecord)");
    expect(ui).toContain("isTaskOwner(task) && <ActionButton");
    expect(api).toContain("An escalation reason is required");
    expect(api).toContain('action === "block" ? "blocked"');
    expect(api).toContain('action === "submit" ? "submitted"');
    expect(api).toContain('action === "resolve" ? "resolved"');
    expect(api).toContain('action === "close" ? "closed"');
  });

  it("links task assignment notifications back to the task and PM escalation recipient", () => {
    expect(migration).toContain("ADD COLUMN IF NOT EXISTS work_item_id uuid");
    expect(migration).toContain("public.pke_has_project_permission(project_id, 'project.tasks.resolve')");
    expect(migration).toContain("pke_user_has_active_project_role(wi.project_id, wi.owner_role_code)");
    expect(api).toContain("work_item_id,recipient_user_id");
    expect(api).toContain("recordedEvent.rows[0].id");
    expect(api).toContain("createdEvent.rows[0].id");
    expect(api).toContain('["assign","escalate","submit","block","resolve","close"].includes(action)');
    expect(api).toContain("Tugas menunggu review PM: ");
    expect(api).toContain("Tugas terblokir: ");
    expect(api).toContain('normalizedEventType === "checkpoint" ? "verify_checkpoints"');
    expect(migration).toContain("event_type = 'checkpoint' AND public.pke_has_truck_trip_permission(truck_trip_id, 'verify_checkpoints')");
    expect(api).toContain('const targetRole = notifyPm ? "pm" : roleCode');
    expect(api).toContain("work_item_id, recipient_user_id");
    expect(schema).toContain('work_item_id: uuid("work_item_id")');
    expect(schema).toContain('pgTable("project_work_items"');
    expect(schema).toContain('pgTable("project_work_item_events"');
  });

  it("builds PM readiness gates only from source-backed Project endpoints", () => {
    expect(ui).toContain("Kesiapan Project · sumber data");
    expect(ui).toContain("get(`/contract-programs?projectId=");
    expect(ui).toContain("get(`/inventory-lots?projectId=");
    expect(ui).toContain("get(`/projects/${encodeURIComponent(projectId)}/document-requirements");
    expect(ui).toContain("get(`/reports/project/${encodeURIComponent(projectId)}");
    expect(ui).toContain("Production & QA release");
    expect(ui).toContain("Vessel, loading & laytime");
    expect(ui).toContain("LC discrepancy & presentation");
    expect(ui).toContain("Belum terintegrasi");
  });

  it("exposes My Work and PM task roll-up without granting source transaction permissions", () => {
    expect(ui).toContain('path="/my-work"');
    expect(ui).toContain("function MyWorkPage");
    expect(ui).toContain("PM Control Tower · Tindak lanjut");
    expect(ui).toContain('hasProjectPermission("project.tasks.resolve", activeUser)');
    const taskWorkspace = ui.slice(ui.indexOf("function MyWorkPage"), ui.indexOf("function NotificationsPage"));
    expect(taskWorkspace).not.toContain("finance.update");
  });
  it("pins the final task migration checksum and rejects malformed PostgreSQL DO quoting", () => {
    expect(migration).toContain("DO $$\nBEGIN");
    expect(migration).toContain("END $$;");
    expect(crypto.createHash("sha256").update(migration).digest("hex")).toBe("f61edb6ee54d7294a13cfd0a7319c4dee03299f718a3efdb6805081a50df2780");
    expect(migration).not.toContain("DO $\nBEGIN");
    expect(runner).toContain("PREPARED_MIGRATION_PINS");
    expect(runner).toContain("Prepared migration checksum mismatch");
    expect(runner).toContain("MIGRATE_048_CONFIRM");
    expect(runner).toContain("MIGRATE_049_CONFIRM");
    expect(runner).toContain("MIGRATION_BACKUP_REFERENCE");
    expect(runner).toContain("050_inventory_holds_legacy_schema_alignment.sql");
    expect(runner).toContain("exact036to050");
    expect(runner).toContain("Migration 050 is prepared only.");
  });

  it("aligns the pre-existing legacy inventory_holds table with the API contract", () => {
    expect(inventoryMigration).toContain("ADD COLUMN IF NOT EXISTS held_quantity numeric");
    expect(inventoryMigration).toContain("ADD COLUMN IF NOT EXISTS idempotency_key text");
    expect(inventoryMigration).toContain("held_quantity = COALESCE(held_quantity, quantity)");
    expect(inventoryMigration).toContain("unit = COALESCE(unit, unit_code)");
    expect(inventoryMigration).toContain("created_by = COALESCE(created_by, placed_by)");
    expect(inventoryMigration).toContain("ALTER COLUMN idempotency_key SET NOT NULL");
    expect(inventoryMigration).toContain("CREATE UNIQUE INDEX IF NOT EXISTS inventory_holds_idempotency_key_uidx");
    expect(crypto.createHash("sha256").update(inventoryMigration).digest("hex")).toBe("e6c883652c841c3ffb597b81ae403c09f6f9015ee48d914ec6a0216a17c488ab");
    const holdApi = api.slice(api.indexOf('app.post("/api/v1/inventory-holds"'), api.indexOf("// Shipment allocations (P06)"));
    expect(holdApi).toContain("!actorId");
    expect(holdApi).toContain("hold_type, quantity, unit_code, reason, status, placed_by, placed_at");
    expect(holdApi).toContain("held_quantity, unit, idempotency_key, created_by, created_at, updated_at");
    expect(holdApi).toContain("'operational'");
  });

  it("uses a SECURITY DEFINER membership helper for PM task notifications under RLS", () => {
    expect(notificationMigration).toContain("public.pke_is_active_project_member(project_id, recipient_user_id)");
    expect(notificationMigration).toContain("public.pke_has_project_permission(project_id, 'project.tasks.resolve')");
    expect(notificationMigration).not.toContain("FROM public.project_members pm");
    expect(crypto.createHash("sha256").update(notificationMigration).digest("hex")).toBe("acda688d928ef06e2a8a069953976d0fa57f8fa7a5a0d988534d7da189d8a927");
    expect(runner).toContain("051_task_notification_recipient_rls_helper.sql");
    expect(runner).toContain("exact036to051");
    expect(runner).toContain("Migration 051 is prepared only.");
  });


  it("includes isolated real-API negatives for cross-Project tasks, event history and recipient-scoped notifications", () => {
    const start = integrationAcceptance.indexOf('it("enforces Project-scoped work-item reads and recipient-scoped notifications through the real API and RLS"');
    const end = integrationAcceptance.indexOf('it("suspends and reactivates PM with ownership-guarded assignment restoration"', start);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const acceptance = integrationAcceptance.slice(start, end);
    expect(acceptance).toContain('foreignProjectId = "d0000000-0000-4000-8000-000000000002"');
    expect(acceptance).toContain('crossProjectEvents.body.events).toHaveLength(0)');
    expect(acceptance).toContain('crossProjectMutation.status).toBe(404)');
    expect(acceptance).toContain('expect(unassignedTasks.body.workItems.map((item: any) => item.id)).not.toContain(workItemId)');
    expect(acceptance).toContain('unassignedEvents.body.events).toHaveLength(0)');
    expect(acceptance).toContain('pmInboxIds).not.toContain(viewerNotification.rows[0].id)');
    expect(acceptance).toContain('viewerInboxIds).not.toContain(pmNotification.rows[0].id)');
    expect(api).toContain('WHERE recipient_user_id = $1::uuid');
    expect(notificationBaseMigration).toContain('recipient_user_id = public.pke_current_user_id()');
  });

  it("defines a real-API PM-to-assignee Work Item golden lifecycle acceptance", () => {
    const start = integrationAcceptance.indexOf('it("executes the PM-to-assignee Work Item golden lifecycle through the real API and RLS"');
    const end = integrationAcceptance.indexOf('it("enforces Project-scoped work-item reads and recipient-scoped notifications through the real API and RLS"', start);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const acceptance = integrationAcceptance.slice(start, end);
    for (const evidence of [
      'ownerRoleCode: "field_manager"',
      'expect(duplicate.status).toBe(409)',
      'expect(wrongRoleAttempt.status).toBe(403)',
      'action: "acknowledge"',
      'action: "start"',
      'action: "submit"',
      'action: "resolve"',
      'action: "close"',
      '"created", "acknowledged", "started", "submitted", "resolved", "closed"',
      'public.user_notifications WHERE work_item_id=$1::uuid',
    ]) expect(acceptance).toContain(evidence);
  });

  it("pins the real-API negative acceptance runner to the isolated pke_acceptance database", () => {
    expect(acceptanceRunner).toContain('const EXPECTED_DATABASE = "pke_acceptance"');
    expect(acceptanceRunner).toContain('const EXPECTED_HOST = "ep-cold-term-b35ld1wx.c-4.ap-southeast-1.aws.neon.tech"');
    expect(acceptanceRunner).toContain('validateUrl(runtimeUrl, EXPECTED_DATABASE, "app_runtime_secure"');
    expect(acceptanceRunner).toContain('validateUrl(ownerUrl, EXPECTED_DATABASE, "neondb_owner"');
    expect(acceptanceRunner).toContain('if (process.env.VERCEL || process.env.VERCEL_ENV)');
    expect(acceptanceRunner).toContain('PKE_ACCEPTANCE_TEST_MODE: "true"');
  });

  it("keeps task event history bound to the same RLS-visible Project work item", () => {
    const eventsRoute = api.slice(
      api.indexOf('app.get("/api/v1/projects/:projectId/work-items/:id/events"'),
      api.indexOf('app.post("/api/v1/projects/:projectId/work-items"'),
    );
    expect(eventsRoute).toContain("requireAuth");
    expect(eventsRoute).toContain("e.project_id=$1::uuid AND e.work_item_id=$2::uuid");
    expect(migration).toContain("CREATE POLICY pke_project_work_item_events_select");
    expect(migration).toContain("SELECT 1 FROM public.project_work_items wi");
    expect(migration).toContain("wi.id = project_work_item_events.work_item_id");
    expect(migration).toContain("wi.project_id = project_work_item_events.project_id");
    expect(migration).toContain("ALTER TABLE public.project_work_item_events FORCE ROW LEVEL SECURITY");
    expect(migration).toContain("REVOKE UPDATE, DELETE ON public.project_work_item_events FROM app_runtime_secure");
  });

  it("isolates operational reason and comment drafts by work-item ID", () => {
    const workPage = ui.slice(ui.indexOf("function MyWorkPage("), ui.indexOf("function NotificationsPage("));
    expect(workPage).toContain('const [actionReasons, setActionReasons] = useState<Record<string, string>>({});');
    expect(workPage).toContain('const taskReason = actionReasons[task.id] || ""');
    expect(workPage).toContain('[task.id]: e.target.value');
    expect(workPage).toContain('reason: taskReason');
    expect(workPage).toContain('comment: taskReason');
    expect(workPage).not.toContain('value={actionReason}');
  });

  it("keeps Manual Trial event history scoped to the matching parent work item and Project", () => {
    const start = demoRoutes.indexOf('app.get("/api/v1/projects/:projectId/work-items/:id/events"');
    const end = demoRoutes.indexOf('app.post("/api/v1/projects/:projectId/work-items"', start);
    const demoEventRoute = demoRoutes.slice(start, end);
    expect(demoEventRoute).toContain('find((w:any)=>w.id===workItemId&&w.project_id===projectId)');
    expect(demoEventRoute).toContain('filter((e:any)=>e.work_item_id===workItemId&&e.project_id===projectId)');
    expect(demoEventRoute).toContain('item.owner_role_code!==roleCode');
    expect(demoEventRoute).toContain('return res.status(404)');
  });

  it("keeps Admin People & Work as a read-only overview and routes changes to the authorized Project queue", () => {
    expect(adminWorkCenter).toContain("Work Overview");
    expect(adminWorkCenter).toMatch(/halaman ini bersifat monitoring/i);
    expect(adminWorkCenter).toContain("onOpenProject(String(item.project_id), String(item.id))");
    expect(adminWorkCenter).toContain("Buka tugas →");
    expect(adminWorkCenter).not.toMatch(/\b(post|patch|put|delete)\s*\(/i);
    expect(adminWorkCenter).not.toMatch(/Transfer lintas proyek.{0,80}(button|onClick)/i);
  });

  it("renders per-task reason inputs and exposes lifecycle actions behind state and permission gates", () => {
    const workPage = ui.slice(ui.indexOf("function MyWorkPage("), ui.indexOf("function NotificationsPage("));
    expect(workPage).toContain('rows.map(task => { const taskReason = actionReasons[task.id] || ""');
    expect(workPage).toContain('value={taskReason} onChange={e => setActionReasons(previous => ({ ...previous, [task.id]: e.target.value }))}');
    for (const action of ['"block"', '"reopen"', '"escalate"', '"comment"']) expect(workPage).toContain(action);
    expect(workPage).toContain('task.status === "submitted" && canResolve');
    expect(workPage).toContain('task.status === "resolved" && canResolve');
    expect(workPage).toContain('className="work-queue-task-card"');
    expect(workQueueStyles).toContain(".work-queue-task-card .form-actions button{min-height:44px");
    expect(workQueueStyles).toContain(".work-queue-task-card .form-field input{min-height:44px");
    expect(adminWorkStyles).toContain(".pke-pw-work-meta button{min-height:44px");
    expect(browserAcceptance).toContain("mobileQueueViewport");
    expect(browserAcceptance).toContain("adminWorkLayout");
  });

});
