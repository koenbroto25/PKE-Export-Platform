/**
 * Acceptance cleanup verifier.
 */
import type { MockStorageAdapter } from "./mock-storage-adapter";

export type CleanupResult = { passed: boolean; checks: Array<{ name: string; passed: boolean; detail?: string }> };

export class AcceptanceCleanupVerifier {
  private storage: MockStorageAdapter | null = null;
  private sqlQueries: Array<{ name: string; sql: string; expectedMax: number }> = [];

  setStorage(storage: MockStorageAdapter): void { this.storage = storage; }
  registerCountQuery(name: string, sql: string, expectedMax = 0): void { this.sqlQueries.push({ name, sql, expectedMax }); }

  verifyStorageEmpty(): { name: string; passed: boolean; detail?: string } {
    if (!this.storage) return { name: "storage-empty", passed: false, detail: "Storage adapter is not configured; cleanup cannot be verified." };
    const count = this.storage.objectCount;
    const keys = this.storage.keys;
    return { name: "storage-empty", passed: count === 0, detail: count === 0 ? undefined : `Storage has ${count} objects: ${keys.join(", ")}` };
  }

  async verifyNoSdFixtures(queryFn: (sql: string) => Promise<{ rows: Array<{ count: string }> }>): Promise<Array<{ name: string; passed: boolean; detail?: string }>> {
    const results: Array<{ name: string; passed: boolean; detail?: string }> = [];
    const defaults = [
      { name: "users-sd-emails", sql: "SELECT count(*)::text FROM public.users WHERE email LIKE 'SD-ACCEPTANCE-%'", expectedMax: 0 },
      { name: "projects-sd-names", sql: "SELECT count(*)::text FROM public.projects WHERE name LIKE 'SD-ACCEPTANCE-%'", expectedMax: 0 },
      { name: "audit-events-sd-actions", sql: "SELECT count(*)::text FROM public.audit_events WHERE action::text LIKE '%SD-ACCEPTANCE%'", expectedMax: 0 },
      { name: "pm-appointments-sd-reasons", sql: "SELECT count(*)::text FROM public.pm_appointment_events WHERE reason LIKE 'SD-ACCEPTANCE%'", expectedMax: 0 },
    ];
    for (const check of [...defaults, ...this.sqlQueries]) {
      try {
        const result = await queryFn(check.sql);
        const count = parseInt(result.rows[0]?.count || "0", 10);
        results.push({ name: check.name, passed: count <= check.expectedMax, detail: count <= check.expectedMax ? undefined : `Found ${count} rows (expected <= ${check.expectedMax})` });
      } catch (err) {
        results.push({ name: check.name, passed: false, detail: `Query failed: ${err instanceof Error ? err.message : String(err)}` });
      }
    }
    return results;
  }

  async verify(queryFn?: (sql: string) => Promise<{ rows: Array<{ count: string }> }>): Promise<CleanupResult> {
    const checks: Array<{ name: string; passed: boolean; detail?: string }> = [];
    checks.push(this.verifyStorageEmpty());
    if (!queryFn) {
      checks.push({ name: "database-fixtures-empty", passed: false, detail: "Database query function is not configured; fixture cleanup cannot be verified." });
    } else {
      const dbChecks = await this.verifyNoSdFixtures(queryFn);
      checks.push(...dbChecks);
    }
    return { passed: checks.every((c) => c.passed), checks };
  }

  reset(): void { this.sqlQueries = []; if (this.storage) this.storage.clear(); }
}
