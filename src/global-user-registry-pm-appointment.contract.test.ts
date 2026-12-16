import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read=(path:string)=>readFileSync(join(process.cwd(),path),"utf8");
const api=read("src/index.ts");
const app=read("frontend/src/App.tsx");
const migration=read("migrations/144_global_user_registry_pm_appointment.sql");
const candidateRegistry=read("migrations/132_pm_candidate_registry.sql");

describe("Global User Registry PM appointment contract",()=>{
  it("appoints any active Auth-linked global user without requiring a global PM role",()=>{
    expect(migration).toContain("public.pke_admin_appoint_pm");
    expect(migration).toContain("v_user.is_active IS DISTINCT FROM true");
    expect(migration).toContain("v_user.neon_auth_user_id IS NULL");
    expect(migration).not.toContain("v_user.role");
    expect(api).toContain("SELECT is_active,neon_auth_user_id FROM public.users WHERE id=$1::uuid FOR UPDATE");
    expect(api).not.toContain('eligible.role!=="pm"');
  });
  it("keeps the Admin as the only global account and appointment authority",()=>{
    const start=api.indexOf('app.post("/api/v1/admin/pm-appointments"');
    const route=api.slice(start,start+2600);
    expect(route).toContain("requireAuth, requireAdmin");
    expect(migration).toContain("public.pke_is_platform_admin()");
  });
  it("uses the global user provisioning path and removes PM-only provisioning UI",()=>{
    expect(app).toContain("post('/admin/users/provision'");
    expect(app).not.toContain("Tambah Calon PM");
    expect(app).toContain("candidate_state==='ready_for_appointment'");
    expect(candidateRegistry).toContain("FROM public.users AS u");
    expect(candidateRegistry).toContain("ae.action = 'admin_user_provisioned'");
    expect(candidateRegistry).not.toContain("u.role = 'pm'");
    expect(app).toContain("Semua pengguna aktif dan terhubung dapat dipertimbangkan untuk Global PM Appointment");
  });
  it("preserves project-scoped PM role assignment when creating a Project",()=>{
    const i=api.indexOf('app.post("/api/v1/pm/projects"');
    expect(api.slice(i,i+5000)).toContain("pke_pm_create_project");
    expect(read("migrations/113_pm_appointment_first_project_creation.sql")).toContain("project_role_assignments");
  });
});
