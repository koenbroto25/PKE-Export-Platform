import { afterAll, beforeAll, describe, expect, it } from "vitest";
import pg from "pg";
import { readFileSync } from "node:fs";

const url = process.env.LOCAL_TEST_DATABASE_URL || "";
const ownerUrl = new URL(url);
ownerUrl.username = "pke_ci_owner";
ownerUrl.password = "ci_owner_password";
const ownerPool = new pg.Pool({ connectionString: ownerUrl.toString(), max: 2 });
const runtimePool = new pg.Pool({ connectionString: url, max: 2 });
const migration = readFileSync(new URL("../../migrations/146_canonical_project_role_policy_rls.sql", import.meta.url), "utf8");

describe("Migration 146 real PostgreSQL RLS acceptance", () => {
  beforeAll(async () => {
    await ownerPool.query(`
      DO $r$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='neondb_owner') THEN
          EXECUTE 'CREATE ROLE neondb_owner NOLOGIN BYPASSRLS';
        END IF;
      END; $r$;
      ALTER ROLE neondb_owner NOLOGIN BYPASSRLS;
      DROP TABLE IF EXISTS public.pke_ci_role_permission_probe CASCADE;
      DROP TABLE IF EXISTS public.pke_project_role_permission_allowlist CASCADE;
      DROP TABLE IF EXISTS public.pke_project_role_policy CASCADE;
      DROP FUNCTION IF EXISTS public.pke_ci_role_policy_guard() CASCADE;

      CREATE TABLE public.pke_project_role_policy(role_code text PRIMARY KEY);
      CREATE TABLE public.pke_project_role_permission_allowlist(
        role_code text NOT NULL,
        permission_code text NOT NULL,
        PRIMARY KEY(role_code, permission_code)
      );
      ALTER TABLE public.pke_project_role_policy OWNER TO neondb_owner;
      ALTER TABLE public.pke_project_role_permission_allowlist OWNER TO neondb_owner;

      INSERT INTO public.pke_project_role_policy(role_code) VALUES ('pm');
      INSERT INTO public.pke_project_role_permission_allowlist(role_code,permission_code)
      VALUES ('pm','project.read'),('pm','project.update');

      CREATE FUNCTION public.pke_guard_project_role_code_policy()
      RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
      SET search_path TO 'pg_catalog','public'
      AS $f$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM public.pke_project_role_policy p WHERE p.role_code=NEW.role_code) THEN
          RAISE EXCEPTION 'No canonical role policy' USING ERRCODE='42501';
        END IF;
        RETURN NEW;
      END; $f$;
      CREATE FUNCTION public.pke_guard_project_role_permission_allowlist()
      RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
      SET search_path TO 'pg_catalog','public'
      AS $f$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM public.pke_project_role_permission_allowlist a
          WHERE a.role_code=NEW.role_code AND a.permission_code=NEW.permission_code) THEN
          RAISE EXCEPTION 'Permission not allowed' USING ERRCODE='42501';
        END IF;
        RETURN NEW;
      END; $f$;
      ALTER FUNCTION public.pke_guard_project_role_code_policy() OWNER TO neondb_owner;
      ALTER FUNCTION public.pke_guard_project_role_permission_allowlist() OWNER TO neondb_owner;

      CREATE TABLE public.pke_ci_role_permission_probe(
        role_code text NOT NULL, permission_code text NOT NULL
      );
      ALTER TABLE public.pke_ci_role_permission_probe OWNER TO neondb_owner;
      CREATE TRIGGER pke_ci_role_policy_guard BEFORE INSERT ON public.pke_ci_role_permission_probe
      FOR EACH ROW EXECUTE FUNCTION public.pke_guard_project_role_permission_allowlist();

      GRANT USAGE ON SCHEMA public TO app_runtime_secure;
      GRANT SELECT ON public.pke_project_role_permission_allowlist TO app_runtime_secure;
      GRANT INSERT ON public.pke_ci_role_permission_probe TO app_runtime_secure;
    `);
    await ownerPool.query(migration);
  }, 20000);

  afterAll(async () => {
    try {
      await ownerPool.query(`
        DROP TABLE IF EXISTS public.pke_ci_role_permission_probe CASCADE;
        DROP TABLE IF EXISTS public.pke_project_role_permission_allowlist CASCADE;
        DROP TABLE IF EXISTS public.pke_project_role_policy CASCADE;
        DROP FUNCTION IF EXISTS public.pke_guard_project_role_code_policy() CASCADE;
        DROP FUNCTION IF EXISTS public.pke_guard_project_role_permission_allowlist() CASCADE;
      `);
    } catch { /* disposable CI cleanup is best effort */ }
    await ownerPool.end();
    await runtimePool.end();
  });

  it("allows runtime SELECT only on the permission allowlist", async () => {
    const allowed = await runtimePool.query(
      "SELECT role_code,permission_code FROM public.pke_project_role_permission_allowlist ORDER BY permission_code"
    );
    expect(allowed.rows).toEqual([
      { role_code: "pm", permission_code: "project.read" },
      { role_code: "pm", permission_code: "project.update" }
    ]);
    await expect(runtimePool.query("SELECT role_code FROM public.pke_project_role_policy"))
      .rejects.toMatchObject({ code: "42501" });
  });

  it("denies all direct runtime writes to both canonical tables", async () => {
    await expect(runtimePool.query(
      "INSERT INTO public.pke_project_role_permission_allowlist(role_code,permission_code) VALUES ('pm','project.delete')"
    )).rejects.toMatchObject({ code: "42501" });
    await expect(runtimePool.query(
      "UPDATE public.pke_project_role_permission_allowlist SET permission_code='project.delete' WHERE permission_code='project.read'"
    )).rejects.toMatchObject({ code: "42501" });
    await expect(runtimePool.query(
      "DELETE FROM public.pke_project_role_permission_allowlist WHERE permission_code='project.read'"
    )).rejects.toMatchObject({ code: "42501" });
    await expect(runtimePool.query(
      "INSERT INTO public.pke_project_role_policy(role_code) VALUES ('buyer')"
    )).rejects.toMatchObject({ code: "42501" });
  });

  it("keeps the SECURITY DEFINER role guard functional while runtime cannot read policy tables directly", async () => {
    const valid = await runtimePool.query(
      "INSERT INTO public.pke_ci_role_permission_probe(role_code,permission_code) VALUES ('pm','project.read') RETURNING role_code"
    );
    expect(valid.rows[0].role_code).toBe("pm");
    await expect(runtimePool.query(
      "INSERT INTO public.pke_ci_role_permission_probe(role_code,permission_code) VALUES ('pm','project.delete')"
    )).rejects.toMatchObject({ code: "42501" });
  });

  it("leaves both canonical tables with RLS enabled and no direct policy-table runtime policy", async () => {
    const state = await ownerPool.query(`
      SELECT c.relname,c.relrowsecurity
        FROM pg_class c
       WHERE c.oid IN (
         'public.pke_project_role_policy'::regclass,
         'public.pke_project_role_permission_allowlist'::regclass
       )
       ORDER BY c.relname
    `);
    expect(state.rows).toEqual([
      { relname: "pke_project_role_permission_allowlist", relrowsecurity: true },
      { relname: "pke_project_role_policy", relrowsecurity: true }
    ]);
    const policies = await ownerPool.query(
      "SELECT count(*)::int AS n FROM pg_policies WHERE schemaname='public' AND tablename='pke_project_role_policy'"
    );
    expect(policies.rows[0].n).toBe(0);
  });
});
