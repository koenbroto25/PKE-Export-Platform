import { describe, expect, it } from "vitest";
import { MockStorageAdapter } from "./mock-storage-adapter";
import { FixtureFactory } from "./fixture-factory";
import { AcceptanceCleanupVerifier } from "./acceptance-cleanup-verifier";
import { TransactionBoundPoolAdapter } from "./acceptance-pool-adapter";
import crypto from "node:crypto";

describe("Phase A: Acceptance Harness Infrastructure", () => {
  describe("MockStorageAdapter", () => {
    it("uploads and verifies an object with correct SHA-256", async () => {
      const storage = new MockStorageAdapter();
      const body = Buffer.from("test,csv,content\n");
      const sha256 = crypto.createHash("sha256").update(body).digest("hex");
      const result = await storage.uploadObject("reports/test.csv", "text/csv", body, sha256);
      expect(result.objectKey).toBe("reports/test.csv");
      expect(result.size).toBe(body.length);
      expect(result.sha256).toBe(sha256);
      expect(result.etag).toBeTruthy();
    });

    it("rejects upload with mismatched SHA-256", async () => {
      const storage = new MockStorageAdapter();
      await expect(storage.uploadObject("test.csv", "text/csv", Buffer.from("test"), "wrong-sha256")).rejects.toThrow(/SHA-256 mismatch/);
    });

    it("verifies existing object by size and checksum", async () => {
      const storage = new MockStorageAdapter();
      const body = Buffer.from("verify me");
      const sha256 = crypto.createHash("sha256").update(body).digest("hex");
      await storage.uploadObject("reports/verify.csv", "text/csv", body, sha256);
      const result = await storage.verifyObject("reports/verify.csv", body.length, sha256);
      expect(result.sha256).toBe(sha256);
    });

    it("fails verification for non-existent object", async () => {
      const storage = new MockStorageAdapter();
      await expect(storage.verifyObject("nonexistent.csv", 100, "abc")).rejects.toThrow(/object not found/);
    });

    it("deletes an object", async () => {
      const storage = new MockStorageAdapter();
      const body = Buffer.from("delete me");
      const sha256 = crypto.createHash("sha256").update(body).digest("hex");
      await storage.uploadObject("to-delete.csv", "text/csv", body, sha256);
      expect(storage.hasObject("to-delete.csv")).toBe(true);
      await storage.deleteObject("to-delete.csv");
      expect(storage.hasObject("to-delete.csv")).toBe(false);
    });

    it("generates presigned download URL", async () => {
      const storage = new MockStorageAdapter();
      const body = Buffer.from("download me");
      const sha256 = crypto.createHash("sha256").update(body).digest("hex");
      await storage.uploadObject("reports/download.csv", "text/csv", body, sha256);
      const result = await storage.presignedDownload("reports/download.csv");
      expect(result.downloadUrl).toContain("mock://download/");
      expect(result.expiresInSeconds).toBeGreaterThan(0);
    });

    it("supports failure injection", async () => {
      const storage = new MockStorageAdapter();
      storage.setFailUpload(true);
      await expect(storage.uploadObject("fail.csv", "text/csv", Buffer.from("x"), "x")).rejects.toThrow(/upload failed/);
      storage.setFailUpload(false);
      storage.setFailVerify(true);
      const body = Buffer.from("test");
      const sha256 = crypto.createHash("sha256").update(body).digest("hex");
      await storage.uploadObject("test.csv", "text/csv", body, sha256);
      await expect(storage.verifyObject("test.csv", body.length, sha256)).rejects.toThrow(/verify failed/);
    });

    it("tracks upload and download counts", async () => {
      const storage = new MockStorageAdapter();
      expect(storage.uploadCount).toBe(0);
      const body = Buffer.from("count");
      const sha256 = crypto.createHash("sha256").update(body).digest("hex");
      await storage.uploadObject("count.csv", "text/csv", body, sha256);
      expect(storage.uploadCount).toBe(1);
      await storage.presignedDownload("count.csv");
      expect(storage.downloadCount).toBe(1);
    });

    it("clears all objects and resets counters", async () => {
      const storage = new MockStorageAdapter();
      const body = Buffer.from("clear");
      const sha256 = crypto.createHash("sha256").update(body).digest("hex");
      await storage.uploadObject("a.csv", "text/csv", body, sha256);
      await storage.uploadObject("b.csv", "text/csv", body, sha256);
      expect(storage.objectCount).toBe(2);
      storage.clear();
      expect(storage.objectCount).toBe(0);
      expect(storage.uploadCount).toBe(0);
    });
  });

  describe("FixtureFactory", () => {
    it("creates admin user with correct role and active state", () => {
      const factory = new FixtureFactory();
      const admin = factory.createAdminUser();
      expect(admin.role).toBe("admin");
      expect(admin.is_active).toBe(true);
      expect(admin.neon_auth_user_id).toBeTruthy();
      expect(admin.email).toContain("SD-ACCEPTANCE-admin-");
    });

    it("creates PM user with role=pm", () => {
      const factory = new FixtureFactory();
      const pm = factory.createPmUser();
      expect(pm.role).toBe("pm");
      expect(pm.is_active).toBe(true);
    });

    it("creates PM candidate with inactive and unlinked state", () => {
      const factory = new FixtureFactory();
      const candidate = factory.createPmCandidate();
      expect(candidate.role).toBe("pm");
      expect(candidate.is_active).toBe(false);
      expect(candidate.neon_auth_user_id).toBeNull();
    });

    it("creates finance, accounting, and checker users", () => {
      const factory = new FixtureFactory();
      expect(factory.createFinanceUser().role).toBe("finance");
      expect(factory.createAccountingUser().role).toBe("accounting");
      expect(factory.createAccountingCheckerUser().role).toBe("accounting_checker");
    });

    it("creates project with synthetic name", () => {
      const factory = new FixtureFactory();
      const project = factory.createProject();
      expect(project.name).toContain("SD-ACCEPTANCE-PROJECT-");
      expect(project.status).toBe("active");
      expect(project.target_quantity).toBe(125);
    });

    it("creates shipment with unique code", () => {
      const factory = new FixtureFactory();
      const projectId = factory.nextId();
      const shipment = factory.createShipment(projectId);
      expect(shipment.shipment_code).toContain("SD-SHIP-");
      expect(shipment.quantity).toBeGreaterThan(0);
    });

    it("creates journal entry in draft status", () => {
      const factory = new FixtureFactory();
      const projectId = factory.nextId();
      const entry = factory.createJournalEntry(projectId);
      expect(entry.status).toBe("draft");
    });

    it("creates cost obligation in draft status", () => {
      const factory = new FixtureFactory();
      const projectId = factory.nextId();
      const obligation = factory.createCostObligation(projectId);
      expect(obligation.approval_status).toBe("draft");
      expect(obligation.estimated_total).toBeGreaterThan(0);
    });

    it("generates correct SQL for user insert", () => {
      const factory = new FixtureFactory();
      const user = factory.createAdminUser();
      const { sql, params } = FixtureFactory.insertUserSql(user);
      expect(sql).toContain("INSERT INTO public.users");
      expect(params).toHaveLength(7);
    });

    it("generates correct SQL for project insert", () => {
      const factory = new FixtureFactory();
      const project = factory.createProject();
      const { sql, params } = FixtureFactory.insertProjectSql(project);
      expect(sql).toContain("INSERT INTO public.projects");
      expect(params).toHaveLength(8);
    });

    it("produces unique IDs", () => {
      const factory = new FixtureFactory();
      const ids = new Set<string>();
      for (let i = 0; i < 100; i++) ids.add(factory.nextId());
      expect(ids.size).toBe(100);
    });

    it("resets counter", () => {
      const factory = new FixtureFactory();
      factory.createAdminUser();
      factory.nextSeq;
      factory.reset();
      expect(factory.nextSeq).toBe(1);
    });
  });

  describe("TransactionBoundPoolAdapter", () => {
    it("rejects queries before begin()", async () => {
      const mockClient = { query: () => Promise.resolve({ rows: [] }) } as unknown as import("pg").Client;
      const adapter = new TransactionBoundPoolAdapter(mockClient);
      await expect(adapter.query("SELECT 1")).rejects.toThrow(/No active transaction/);
    });

    it("rejects connect() before begin()", async () => {
      const mockClient = { query: () => Promise.resolve({ rows: [] }) } as unknown as import("pg").Client;
      const adapter = new TransactionBoundPoolAdapter(mockClient);
      await expect(adapter.connect()).rejects.toThrow(/No active transaction/);
    });

    it("tracks transaction state", () => {
      const mockClient = { query: () => Promise.resolve({ rows: [] }) } as unknown as import("pg").Client;
      const adapter = new TransactionBoundPoolAdapter(mockClient);
      expect(adapter.isInTransaction).toBe(false);
    });
  });

  describe("AcceptanceCleanupVerifier", () => {
    it("verifies empty storage passes", () => {
      const storage = new MockStorageAdapter();
      const verifier = new AcceptanceCleanupVerifier();
      verifier.setStorage(storage);
      expect(verifier.verifyStorageEmpty().passed).toBe(true);
    });

    it("verifies non-empty storage fails", async () => {
      const storage = new MockStorageAdapter();
      const verifier = new AcceptanceCleanupVerifier();
      verifier.setStorage(storage);
      const body = Buffer.from("test");
      const sha256 = crypto.createHash("sha256").update(body).digest("hex");
      await storage.uploadObject("leftover.csv", "text/csv", body, sha256);
      const result = verifier.verifyStorageEmpty();
      expect(result.passed).toBe(false);
      expect(result.detail).toContain("1 objects");
    });

    it("registers and runs custom count queries", async () => {
      const verifier = new AcceptanceCleanupVerifier();
      verifier.registerCountQuery("custom-check", "SELECT 0::text as count", 0);
      const mockQueryFn = async () => ({ rows: [{ count: "0" }] });
      const results = await verifier.verifyNoSdFixtures(mockQueryFn);
      const customCheck = results.find((r) => r.name === "custom-check");
      expect(customCheck).toBeDefined();
      expect(customCheck!.passed).toBe(true);
    });

    it("detects SD-prefixed rows", async () => {
      const verifier = new AcceptanceCleanupVerifier();
      const mockQueryFn = async (sql: string) => {
        if (sql.includes("public.users")) return { rows: [{ count: "3" }] };
        return { rows: [{ count: "0" }] };
      };
      const results = await verifier.verifyNoSdFixtures(mockQueryFn);
      const userCheck = results.find((r) => r.name === "users-sd-emails");
      expect(userCheck).toBeDefined();
      expect(userCheck!.passed).toBe(false);
      expect(userCheck!.detail).toContain("3 rows");
    });


    it("fails closed when storage adapter is missing", async () => {
      const verifier = new AcceptanceCleanupVerifier();
      const result = await verifier.verify(async () => ({ rows: [{ count: "0" }] }));
      expect(result.passed).toBe(false);
      expect(result.checks.find((check) => check.name === "storage-empty")?.detail).toMatch(/not configured/);
    });

    it("fails closed when database cleanup query is missing", async () => {
      const verifier = new AcceptanceCleanupVerifier();
      verifier.setStorage(new MockStorageAdapter());
      const result = await verifier.verify();
      expect(result.passed).toBe(false);
      expect(result.checks.find((check) => check.name === "database-fixtures-empty")?.detail).toMatch(/not configured/);
    });

    it("full verify returns aggregated result", async () => {
      const storage = new MockStorageAdapter();
      const verifier = new AcceptanceCleanupVerifier();
      verifier.setStorage(storage);
      const mockQueryFn = async () => ({ rows: [{ count: "0" }] });
      const result = await verifier.verify(mockQueryFn);
      expect(result.passed).toBe(true);
      expect(result.checks.length).toBeGreaterThan(0);
    });
  });
});
