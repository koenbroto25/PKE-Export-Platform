import { afterAll, beforeAll, describe, expect, it } from "vitest";
import pg from "pg";
import { readFileSync } from "node:fs";

const url = process.env.LOCAL_TEST_DATABASE_URL || "";
const ownerUrl = new URL(url);
ownerUrl.username = "pke_ci_owner";
ownerUrl.password = "ci_owner_password";
const ownerPool = new pg.Pool({ connectionString: ownerUrl.toString(), max: 2 });
const runtimePool = new pg.Pool({ connectionString: url, max: 2 });
const admin = "10000000-0000-4000-8000-000000000001";
const legacyPm = "40000000-0000-4000-8000-000000000004";
const legacyProject = "50000000-0000-4000-8000-000000000003";
const legacyRole = "70000000-0000-4000-8000-000000000002";
const legacyAssignment = "80000000-0000-4000-8000-000000000002";
const pm1 = "40000000-0000-4000-8000-000000000001";
const pm2 = "40000000-0000-4000-8000-000000000002";
const unprovisioned = "40000000-0000-4000-8000-000000000003";
const project = "50000000-0000-4000-8000-000000000001";
const otherProject = "50000000-0000-4000-8000-000000000002";
const appt1 = "60000000-0000-4000-8000-000000000001";
const appt2 = "60000000-0000-4000-8000-000000000002";
const appt3 = "60000000-0000-4000-8000-000000000003";
const roleId = "70000000-0000-4000-8000-000000000001";
const assignment = "80000000-0000-4000-8000-000000000001";
const migration = readFileSync(new URL("../../migrations/145_pm_lifecycle_authorization_and_deactivation.sql", import.meta.url), "utf8");

async function adminQuery(sql: string, params: unknown[] = []) {
  const c = await ownerPool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT set_config('app.current_user_id',$1,true)", [admin]);
    const result = await c.query(sql, params);
    await c.query("COMMIT");
    return result;
  } catch (error) {
    await c.query("ROLLBACK").catch(() => {});
    throw error;
  } finally { c.release(); }
}

async function provisionLegacyPm() {
  const c = await runtimePool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT set_config('app.current_user_id',$1,true)", [admin]);
    const result = await c.query(
      "SELECT * FROM public.pke_admin_provision_user($1::text,$2::text,$3::text)",
      ["legacy.pm@example.invalid", "Legacy PM", "Admin-approved legacy PM re-provision test"],
    );
    await c.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await c.query("ROLLBACK").catch(() => {});
    throw error;
  } finally { c.release(); }
}

async function activateUser(userId: string, active: boolean) {
  const c = await runtimePool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT set_config('app.current_user_id',$1,true)", [admin]);
    await c.query(
      "SELECT * FROM public.pke_admin_set_user_active($1::uuid,$2::boolean,$3::text)",
      [userId, active, "CI PM lifecycle test"],
    );
    await c.query("COMMIT");
  } catch (error) {
    await c.query("ROLLBACK").catch(() => {});
    throw error;
  } finally { c.release(); }
}

describe("Migration 145 real PostgreSQL acceptance", () => {
  beforeAll(async () => {
    const c = await ownerPool.connect();
    try {
      await c.query(`
        DO $r$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='neondb_owner') THEN
            EXECUTE 'CREATE ROLE neondb_owner NOLOGIN BYPASSRLS';
          END IF;
        END; $r$;
        ALTER ROLE neondb_owner NOLOGIN BYPASSRLS;
        DROP TRIGGER IF EXISTS pke_user_deactivation_pm_cleanup ON public.users;
        DROP TABLE IF EXISTS public.project_pm_ownership_events, public.project_pm_ownership,
          public.pm_appointments, public.project_role_assignments, public.project_roles,
          public.projects, public.approval_events, public.audit_events CASCADE;
        DROP FUNCTION IF EXISTS public.pke_project_role_assignment_guard_test() CASCADE;
        DROP FUNCTION IF EXISTS public.pke_after_user_deactivation_pm_cleanup() CASCADE;
        DROP FUNCTION IF EXISTS public.pke_guard_project_pm_ownership_eligibility() CASCADE;
        DROP FUNCTION IF EXISTS public.pke_guard_pm_appointment_eligibility() CASCADE;
        DROP FUNCTION IF EXISTS public.pke_admin_provision_user(text,text,text) CASCADE;
        DROP FUNCTION IF EXISTS public.pke_admin_set_user_active(uuid,boolean,text) CASCADE;
        DROP FUNCTION IF EXISTS public.pke_admin_set_pm_appointment_status(uuid,text,text) CASCADE;
        DROP FUNCTION IF EXISTS public.pke_is_platform_admin() CASCADE;
        DROP FUNCTION IF EXISTS public.pke_current_user_id() CASCADE;

        CREATE TABLE public.projects(id uuid PRIMARY KEY);
        CREATE TABLE public.approval_events(
          id bigserial PRIMARY KEY, entity_type text NOT NULL, entity_id uuid NOT NULL,
          action text NOT NULL, approved_by uuid, status text NOT NULL,
          created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
        );
        CREATE TABLE public.audit_events(
          id bigserial PRIMARY KEY, actor_user_id uuid, actor_type text NOT NULL,
          actor_role text NOT NULL, action text NOT NULL, target_type text NOT NULL,
          target_id uuid NOT NULL, project_id uuid, reason text, before_snapshot jsonb,
          after_snapshot jsonb, metadata jsonb, outcome text NOT NULL, created_at timestamptz DEFAULT now()
        );
        CREATE TABLE public.project_roles(id uuid PRIMARY KEY, project_id uuid NOT NULL, role_code text NOT NULL);
        CREATE TABLE public.project_role_assignments(
          id uuid PRIMARY KEY, project_id uuid NOT NULL, project_member_id uuid NOT NULL,
          user_id uuid NOT NULL, project_role_id uuid NOT NULL, is_active boolean NOT NULL,
          assigned_at timestamptz DEFAULT now(), assigned_by uuid NOT NULL,
          revoked_at timestamptz, revoked_by uuid, revoke_reason text, updated_at timestamptz DEFAULT now()
        );
        CREATE TABLE public.pm_appointments(
          id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES public.users(id),
          status text NOT NULL CHECK(status IN ('active','suspended','revoked')),
          appointed_by uuid NOT NULL REFERENCES public.users(id), appointed_at timestamptz DEFAULT now(),
          status_changed_by uuid, status_changed_at timestamptz, status_reason text,
          created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(),
          CHECK((status='active' AND status_reason IS NULL) OR status<>'active')
        );
        CREATE TABLE public.project_pm_ownership(
          project_id uuid PRIMARY KEY REFERENCES public.projects(id),
          pm_user_id uuid NOT NULL REFERENCES public.users(id),
          appointment_id uuid NOT NULL REFERENCES public.pm_appointments(id),
          assigned_by uuid NOT NULL REFERENCES public.users(id),
          assigned_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
        );
        CREATE TABLE public.project_pm_ownership_events(
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(), project_id uuid NOT NULL REFERENCES public.projects(id),
          from_pm_user_id uuid REFERENCES public.users(id), to_pm_user_id uuid NOT NULL REFERENCES public.users(id),
          actor_user_id uuid NOT NULL REFERENCES public.users(id), reason text NOT NULL CHECK(length(btrim(reason))>=5),
          created_at timestamptz DEFAULT now()
        );
        ALTER TABLE public.projects OWNER TO neondb_owner;
        ALTER TABLE public.approval_events OWNER TO neondb_owner;
        ALTER TABLE public.audit_events OWNER TO neondb_owner;
        ALTER TABLE public.project_roles OWNER TO neondb_owner;
        ALTER TABLE public.project_role_assignments OWNER TO neondb_owner;
        ALTER TABLE public.pm_appointments OWNER TO neondb_owner;
        ALTER TABLE public.project_pm_ownership OWNER TO neondb_owner;
        ALTER TABLE public.project_pm_ownership_events OWNER TO neondb_owner;
        GRANT USAGE ON SCHEMA public TO neondb_owner;
        GRANT SELECT, UPDATE ON public.users TO neondb_owner;
        ALTER TABLE public.project_pm_ownership ENABLE ROW LEVEL SECURITY;
        ALTER TABLE public.project_pm_ownership FORCE ROW LEVEL SECURITY;
        ALTER TABLE public.project_pm_ownership_events ENABLE ROW LEVEL SECURITY;
        ALTER TABLE public.project_pm_ownership_events FORCE ROW LEVEL SECURITY;

        CREATE FUNCTION public.pke_current_user_id() RETURNS uuid LANGUAGE sql STABLE
        SET search_path TO 'pg_catalog'
        AS $f$ SELECT NULLIF(current_setting('app.current_user_id',true),'')::uuid $f$;
        CREATE FUNCTION public.pke_is_platform_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
        SET search_path TO 'pg_catalog','public'
        AS $f$ SELECT EXISTS(SELECT 1 FROM public.users u WHERE u.id=public.pke_current_user_id() AND u.role::text='admin' AND u.is_active=true) $f$;
        CREATE FUNCTION public.pke_admin_set_pm_appointment_status(p_appointment_id uuid,p_status text,p_reason text)
        RETURNS public.pm_appointments LANGUAGE plpgsql SECURITY DEFINER
        SET search_path TO 'pg_catalog','public'
        AS $f$
        DECLARE v_row public.pm_appointments%ROWTYPE; v_actor uuid:=public.pke_current_user_id();
        BEGIN
          IF NOT public.pke_is_platform_admin() THEN RAISE EXCEPTION 'Admin required' USING ERRCODE='42501'; END IF;
          UPDATE public.pm_appointments SET status=p_status,status_changed_by=v_actor,status_changed_at=now(),
            status_reason=CASE WHEN p_status='active' THEN NULL ELSE p_reason END,updated_at=now()
           WHERE id=p_appointment_id RETURNING * INTO v_row;
          IF NOT FOUND THEN RAISE EXCEPTION 'Appointment missing' USING ERRCODE='P0002'; END IF;
          IF p_status IN ('suspended','revoked') THEN
            UPDATE public.project_role_assignments SET is_active=false,revoked_at=now(),revoked_by=v_actor,
              revoke_reason=p_reason,updated_at=now() WHERE user_id=v_row.user_id AND is_active=true AND revoked_at IS NULL;
          END IF;
          RETURN v_row;
        END; $f$;
        CREATE FUNCTION public.pke_admin_set_user_active(p_user_id uuid,p_is_active boolean,p_reason text)
        RETURNS TABLE(user_id uuid,is_active boolean,neon_auth_user_id uuid)
        LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','public'
        AS $f$
        BEGIN
          IF NOT public.pke_is_platform_admin() THEN RAISE EXCEPTION 'Admin required' USING ERRCODE='42501'; END IF;
          UPDATE public.users SET is_active=p_is_active,updated_at=now() WHERE id=p_user_id;
          RETURN QUERY SELECT u.id,u.is_active,u.neon_auth_user_id FROM public.users u WHERE u.id=p_user_id;
        END; $f$;
        ALTER FUNCTION public.pke_current_user_id() OWNER TO neondb_owner;
        ALTER FUNCTION public.pke_is_platform_admin() OWNER TO neondb_owner;
        ALTER FUNCTION public.pke_admin_set_pm_appointment_status(uuid,text,text) OWNER TO neondb_owner;
        ALTER FUNCTION public.pke_admin_set_user_active(uuid,boolean,text) OWNER TO neondb_owner;
        GRANT EXECUTE ON FUNCTION public.pke_admin_set_pm_appointment_status(uuid,text,text) TO app_runtime_secure;
        GRANT EXECUTE ON FUNCTION public.pke_admin_set_user_active(uuid,boolean,text) TO app_runtime_secure;

        -- Model the existing Production assignment guard's revoke invariants.
        CREATE FUNCTION public.pke_project_role_assignment_guard_test()
        RETURNS trigger LANGUAGE plpgsql
        SET search_path TO 'pg_catalog','public'
        AS $f$
        DECLARE v_role_code text;
        BEGIN
          SELECT role_code INTO v_role_code FROM public.project_roles WHERE id=NEW.project_role_id;
          IF NEW.revoked_at IS NOT NULL AND
             (NEW.is_active IS TRUE OR NEW.revoked_by IS NULL OR length(btrim(coalesce(NEW.revoke_reason,'')))<5) THEN
            RAISE EXCEPTION 'Revoked assignments require inactive state, actor and reason' USING ERRCODE='23514';
          END IF;
          IF v_role_code='pm' AND NOT public.pke_is_platform_admin() THEN
            RAISE EXCEPTION 'PM role assignment requires Platform Admin' USING ERRCODE='42501';
          END IF;
          RETURN NEW;
        END; $f$;
        CREATE TRIGGER pke_project_role_assignment_guard_test
        BEFORE UPDATE ON public.project_role_assignments
        FOR EACH ROW EXECUTE FUNCTION public.pke_project_role_assignment_guard_test();
      `);
      await c.query("ALTER TABLE public.users ALTER COLUMN password_hash DROP NOT NULL");
      await c.query(`
        INSERT INTO public.users(id,email,name,role,password_hash,is_active,neon_auth_user_id)
        VALUES ('${legacyPm}','legacy.pm@example.invalid','Legacy PM','pm',NULL,true,NULL);
        INSERT INTO public.projects(id) VALUES ('${legacyProject}');
        INSERT INTO public.project_roles(id,project_id,role_code)
        VALUES ('${legacyRole}','${legacyProject}','pm');
        INSERT INTO public.project_role_assignments
          (id,project_id,project_member_id,user_id,project_role_id,is_active,assigned_by)
        VALUES ('${legacyAssignment}','${legacyProject}','90000000-0000-4000-8000-000000000002',
          '${legacyPm}','${legacyRole}',true,'${admin}');
      `);
      await c.query(migration);
      await c.query(`
        INSERT INTO public.users(id,email,name,role,is_active,neon_auth_user_id) VALUES
          ('${pm1}','pm1@example.invalid','PM 1','viewer',true,'30000000-0000-4000-8000-000000000011'),
          ('${pm2}','pm2@example.invalid','PM 2','viewer',true,'30000000-0000-4000-8000-000000000012'),
          ('${unprovisioned}','pending@example.invalid','Pending','viewer',true,'30000000-0000-4000-8000-000000000013');
        INSERT INTO public.approval_events(entity_type,entity_id,action,approved_by,status) VALUES
          ('user','${pm1}','admin_user_provisioned','${admin}','succeeded'),
          ('user','${pm2}','admin_user_provisioned','${admin}','succeeded'),
          ('user','${unprovisioned}','admin_user_provisioned','${admin}','pending');
        INSERT INTO public.projects(id) VALUES ('${project}'),('${otherProject}');
        INSERT INTO public.project_roles(id,project_id,role_code) VALUES ('${roleId}','${project}','pm');
      `);
      await adminQuery(`
        INSERT INTO public.pm_appointments(id,user_id,status,appointed_by) VALUES
          ('${appt1}','${pm1}','active','${admin}'),
          ('${appt2}','${pm2}','active','${admin}'),
          ('${appt3}','${unprovisioned}','suspended','${admin}');
        INSERT INTO public.project_role_assignments(id,project_id,project_member_id,user_id,project_role_id,is_active,assigned_by)
        VALUES ('${assignment}','${project}','90000000-0000-4000-8000-000000000001','${pm1}','${roleId}',true,'${admin}');
        INSERT INTO public.project_pm_ownership(project_id,pm_user_id,appointment_id,assigned_by)
        VALUES ('${project}','${pm1}','${appt1}','${admin}');
      `);
    } finally { c.release(); }
  }, 20000);

  afterAll(async () => {
    try {
      await ownerPool.query(`
        DROP TRIGGER IF EXISTS pke_user_deactivation_pm_cleanup ON public.users;
        DROP TABLE IF EXISTS public.project_pm_ownership_events, public.project_pm_ownership,
          public.pm_appointments, public.project_role_assignments, public.project_roles,
          public.projects, public.approval_events, public.audit_events CASCADE;
        DROP FUNCTION IF EXISTS public.pke_project_role_assignment_guard_test() CASCADE;
        DROP FUNCTION IF EXISTS public.pke_after_user_deactivation_pm_cleanup() CASCADE;
        DROP FUNCTION IF EXISTS public.pke_guard_project_pm_ownership_eligibility() CASCADE;
        DROP FUNCTION IF EXISTS public.pke_guard_pm_appointment_eligibility() CASCADE;
        DROP FUNCTION IF EXISTS public.pke_admin_set_user_active(uuid,boolean,text) CASCADE;
        DROP FUNCTION IF EXISTS public.pke_admin_set_pm_appointment_status(uuid,text,text) CASCADE;
        DROP FUNCTION IF EXISTS public.pke_is_platform_admin() CASCADE;
        DROP FUNCTION IF EXISTS public.pke_current_user_id() CASCADE;
        DELETE FROM public.users WHERE id IN ('${pm1}','${pm2}','${unprovisioned}','${legacyPm}');
        ALTER TABLE public.users ALTER COLUMN password_hash SET NOT NULL;
        REVOKE ALL ON public.users FROM neondb_owner;
        REVOKE ALL ON SCHEMA public FROM neondb_owner;
      `);
    } catch { /* disposable CI cleanup is best effort */ }
    await ownerPool.end();
    await runtimePool.end();
  });

  it("enforces Admin provisioning, matching ownership, deactivation cleanup, idempotency, and reassignment", async () => {
    const legacy = await ownerPool.query(`
      SELECT u.is_active, (u.neon_auth_user_id IS NOT NULL) AS auth_linked,
             pra.is_active AS assignment_active, pra.revoked_at IS NOT NULL AS assignment_revoked,
             pra.revoked_by = $2::uuid AS assignment_actor_valid,
             EXISTS(SELECT 1 FROM public.audit_events e
               WHERE e.action='user.pm_legacy_account_deactivated_unregistered' AND e.target_id=u.id) AS user_audited,
             EXISTS(SELECT 1 FROM public.audit_events e
               WHERE e.action='project.pm.assignment_revoked_unregistered_legacy_account' AND e.target_id=pra.id) AS assignment_audited
        FROM public.users u
        JOIN public.project_role_assignments pra ON pra.user_id=u.id
       WHERE u.id=$1::uuid
    `,[legacyPm,admin]);
    expect(legacy.rows[0]).toMatchObject({
      is_active:false,auth_linked:false,assignment_active:false,assignment_revoked:true,
      assignment_actor_valid:true,user_audited:true,assignment_audited:true
    });

    const provisioned = await provisionLegacyPm();
    expect(provisioned).toMatchObject({
      user_id:legacyPm,role:"pm",is_active:false,neon_auth_user_id:null,provisioning_state:"pending_auth"
    });
    const pendingEvent = await ownerPool.query(
      "SELECT status,approved_by FROM public.approval_events WHERE entity_type='user' AND entity_id=$1::uuid AND action='admin_user_provisioned' ORDER BY id DESC LIMIT 1",
      [legacyPm],
    );
    expect(pendingEvent.rows[0]).toMatchObject({ status:"pending",approved_by:admin });
    await expect(adminQuery(`
      INSERT INTO public.pm_appointments(id,user_id,status,appointed_by)
      VALUES ('60000000-0000-4000-8000-000000000005','${legacyPm}','active','${admin}')
    `)).rejects.toMatchObject({ code:"23514" });

    await expect(adminQuery(`
      INSERT INTO public.pm_appointments(id,user_id,status,appointed_by)
      VALUES ('60000000-0000-4000-8000-000000000004','${unprovisioned}','active','${admin}')
    `)).rejects.toMatchObject({ code: "23514" });
    await expect(adminQuery(
      "UPDATE public.pm_appointments SET status='active',status_reason=NULL WHERE id=$1::uuid",
      [appt3],
    )).rejects.toMatchObject({ code: "23514" });
    await expect(adminQuery(`
      INSERT INTO public.project_pm_ownership(project_id,pm_user_id,appointment_id,assigned_by)
      VALUES ('${otherProject}','${pm1}','${appt2}','${admin}')
    `)).rejects.toMatchObject({ code: "23514" });
    await expect(adminQuery(
      "UPDATE public.project_pm_ownership SET pm_user_id=NULL,appointment_id=NULL WHERE project_id=$1::uuid",
      [project],
    )).rejects.toMatchObject({ code: "23514" });

    await activateUser(pm1, false);
    const state = await ownerPool.query(`
      SELECT a.status,o.pm_user_id,o.appointment_id,r.is_active AS assignment_active,
             e.to_pm_user_id,
             EXISTS(SELECT 1 FROM public.audit_events x
               WHERE x.action='project.pm.ownership_cleared_user_deactivated' AND x.project_id=$1::uuid) AS audited
        FROM public.pm_appointments a
        JOIN public.project_pm_ownership o ON o.project_id=$1::uuid
        JOIN public.project_role_assignments r ON r.id=$2::uuid
        JOIN public.project_pm_ownership_events e ON e.project_id=$1::uuid AND e.from_pm_user_id=$3::uuid
       WHERE a.id=$4::uuid ORDER BY e.created_at DESC LIMIT 1
    `,[project,assignment,pm1,appt1]);
    expect(state.rows[0]).toMatchObject({
      status:"revoked",pm_user_id:null,appointment_id:null,assignment_active:false,to_pm_user_id:null,audited:true
    });

    const before = await ownerPool.query(
      "SELECT count(*)::int AS n FROM public.project_pm_ownership_events WHERE project_id=$1::uuid AND from_pm_user_id=$2::uuid AND to_pm_user_id IS NULL",
      [project,pm1],
    );
    await activateUser(pm1, false);
    const after = await ownerPool.query(
      "SELECT count(*)::int AS n FROM public.project_pm_ownership_events WHERE project_id=$1::uuid AND from_pm_user_id=$2::uuid AND to_pm_user_id IS NULL",
      [project,pm1],
    );
    expect(after.rows[0].n).toBe(before.rows[0].n);

    await adminQuery(
      "UPDATE public.project_pm_ownership SET pm_user_id=$1::uuid,appointment_id=$2::uuid WHERE project_id=$3::uuid",
      [pm2,appt2,project],
    );
    await expect(adminQuery(
      "UPDATE public.pm_appointments SET status='active',status_reason=NULL WHERE id=$1::uuid",
      [appt1],
    )).rejects.toMatchObject({ code: "23514" });
    await activateUser(pm1, true);
    await adminQuery(
      "UPDATE public.pm_appointments SET status='active',status_reason=NULL WHERE id=$1::uuid",
      [appt1],
    );
    const reassigned = await ownerPool.query(
      "SELECT pm_user_id,appointment_id FROM public.project_pm_ownership WHERE project_id=$1::uuid",
      [project],
    );
    expect(reassigned.rows[0]).toMatchObject({ pm_user_id:pm2,appointment_id:appt2 });
  });
});
