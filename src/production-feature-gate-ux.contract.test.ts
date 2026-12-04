import { describe, expect, it } from "vitest";
import fs from "node:fs";

const p1 = fs.readFileSync("frontend/src/P1WorkflowWorkbench.tsx", "utf8");
const p2a = fs.readFileSync("frontend/src/MasterDataChangeRequests.tsx", "utf8");
const app = fs.readFileSync("frontend/src/App.tsx", "utf8");

describe("Production schema release gate UX", () => {
  it("explains why the UAT-only P1 workflow is unavailable in Production", () => {
    expect(p1).toContain('e.code==="P1_SCHEMA_RELEASE_BLOCKED"');
    expect(p1).toContain("Workflow P1 belum tersedia");
    expect(p1).toContain("Database Production belum memiliki paket schema");
  });

  it("explains why P16 export documents are unavailable in Production", () => {
    expect(app).toContain("P16 document project-context");
    expect(app).toContain("Modul dokumen belum dirilis ke Production");
  });

  it("explains why P2A candidate register is unavailable in Production", () => {
    expect(app).toContain("P2A candidate register schema");
    expect(app).toContain("Register kandidat P2A belum dirilis ke Production");
  });

  it("explains why P2A master-data change requests are unavailable in Production", () => {
    expect(p2a).toContain("P2A_CHANGE_REQUEST_SCHEMA_BLOCKED");
    expect(p2a).toContain("Modul perubahan master data belum dirilis ke Production");
    expect(p2a).toContain("paket migrasi lulus UAT");
  });
});
