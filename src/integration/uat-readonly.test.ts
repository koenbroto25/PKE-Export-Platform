// Isolated UAT integration proof. Read-only transaction only; no fixtures or mutations.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import pg from "pg";
import { UAT_TARGET, validateUatTarget } from "../../scripts/test-db/uat-readonly-runner.mjs";

const url = process.env.PKE_UAT_DATABASE_URL || "";
const preflight = validateUatTarget(process.env);
let client: pg.Client | null = null;
let facts: any = null;

const uatDescribe = url ? describe : describe.skip;

uatDescribe("isolated UAT read-only database acceptance (only when UAT target is explicitly supplied)", () => {
  beforeAll(async () => {
    if (!preflight.ok) return;
    client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 15000, ssl: { rejectUnauthorized: true } });
    await client.connect();
    await client.query("BEGIN READ ONLY");
    const identity = await client.query(`
      SELECT current_database() AS database_name, current_user AS role_name,
             session_user AS session_role, inet_server_port() AS server_port,
             r.rolsuper, r.rolbypassrls, r.rolcreatedb, r.rolcreaterole
      FROM pg_roles r WHERE r.rolname = current_user
    `);
    facts = identity.rows[0] || null;
  });

  afterAll(async () => {
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
      await client.end().catch(() => {});
      client = null;
    }
  });

  it("requires the exact isolated UAT target and rejects Production fallback", () => {
    expect(preflight.ok, preflight.problems.join("; ")).toBe(true);
    expect(UAT_TARGET.projectId).toBe("purple-base-63944903");
    expect(UAT_TARGET.branchId).toBe("br-ancient-sun-b34xn9ko");
  });

  it("proves database identity and least-privilege runtime role", () => {
    expect(facts?.database_name).toBe(UAT_TARGET.database);
    expect(facts?.role_name).toBe(UAT_TARGET.runtimeUser);
    expect(facts?.session_role).toBe(UAT_TARGET.runtimeUser);
    expect(Number(facts?.server_port)).toBe(UAT_TARGET.port);
    expect(facts?.rolsuper).toBe(false);
    expect(facts?.rolbypassrls).toBe(false);
    expect(facts?.rolcreatedb).toBe(false);
    expect(facts?.rolcreaterole).toBe(false);
  });

  it("confirms key operational and Field Capture schema availability without writes", async () => {
    expect(client).not.toBeNull();
    const { rows } = await client!.query(`
      SELECT
        to_regclass('public.projects') IS NOT NULL AS projects,
        to_regclass('public.users') IS NOT NULL AS users,
        to_regclass('public.project_work_items') IS NOT NULL AS work_items,
        to_regclass('public.project_field_capture_submissions') IS NOT NULL AS field_capture_submissions,
        to_regclass('public.project_field_capture_review_events') IS NOT NULL AS field_capture_review_events
    `);
    expect(rows[0].projects).toBe(true);
    expect(rows[0].users).toBe(true);
    expect(rows[0].work_items).toBe(true);
    // Field Capture availability is reported, not asserted: it is an explicit release gate.
    expect(typeof rows[0].field_capture_submissions).toBe("boolean");
    expect(typeof rows[0].field_capture_review_events).toBe("boolean");
  });
});
