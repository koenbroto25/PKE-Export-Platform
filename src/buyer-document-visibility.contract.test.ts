import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

const ROOT=process.cwd();
const API=readFileSync(join(ROOT,"src","p17-maritime.ts"),"utf8");
const MIGRATION=readFileSync(join(ROOT,"migrations","120_buyer_document_visibility_projection.sql"),"utf8");
const MANIFEST=JSON.parse(readFileSync(join(ROOT,"migration_release_manifest_p20_buyer_documents_120.json"),"utf8"));
const BUYER_UI=readFileSync(join(ROOT,"frontend","src","P17BuyerVisibilityPanel.tsx"),"utf8");
const APP=readFileSync(join(ROOT,"frontend","src","App.tsx"),"utf8");

describe("P20 Buyer shared document projection",()=>{
  it("pins the exact applied migration source hash and records Production application",()=>{
    const hash=createHash("sha256").update(MIGRATION).digest("hex");
    expect(MANIFEST.migrations[0].sha256).toBe(hash);
    expect(MANIFEST.production_application).toBe("applied");
    expect(MANIFEST.migrations[0].application_status).toBe("applied");
    expect(MANIFEST.migrations[0].status).toBe("applied");
    expect(MANIFEST.migrations[0].applied_to_branch).toBe("production");
    expect(MANIFEST.migrations[0].applied_to_branch_id).toBe("br-damp-shape-b3xlh4nr");
    expect(MANIFEST.production_ledger_reconciliation).toMatchObject({status:"recorded",ledger_id:73,filename:MANIFEST.migrations[0].filename,sha256:hash,verified_against_live_production:true});
    expect(MANIFEST.source_header_reconciliation.status).toBe("historical_comment_retained_to_preserve_applied_source_hash");
  });
  it("requires approved, verified, retained, non-held private documents and an active Project-wide view grant at RLS",()=>{
    for(const token of ["status = 'approved'","upload_verified_at IS NOT NULL","sha256_checksum IS NOT NULL","storage_bucket = 'pke-private-documents'","legal_hold IS FALSE","expiry_date >= CURRENT_DATE","mapping_status = 'active'","scope = 'documents_view'","shipment_id IS NULL"]) expect(MIGRATION).toContain(token);
    expect(MIGRATION).toContain("buyer_project_export_documents_read");
  });

  it("returns only safe document metadata and does not expose object keys or internal notes",()=>{
    expect(API).toContain('app.get("/api/v1/buyer/documents"');
    expect(API).toContain("d.status='approved'");
    expect(API).toContain("d.upload_verified_at IS NOT NULL");
    expect(API).toContain("g.scope='documents_view'");
    expect(API).toContain("filename:d.original_filename");
    expect(API).not.toContain("objectKey:d.object_key");
    expect(API).not.toContain("notes:d.notes");
  });

  it("requires both view and download grants before issuing a short-lived private signed URL",()=>{
    expect(API).toContain('app.get("/api/v1/buyer/documents/:documentId/download"');
    expect(API).toContain("view_grant.scope='documents_view'");
    expect(API).toContain("download_grant.scope='documents_download'");
    expect(API).toContain("privateStorage.presignedDownload");
    expect(API).toContain("expiresInSeconds:signed.expiresInSeconds");
  });

  it("allows PM to grant view and download separately and surfaces documents in Buyer Portal",()=>{
    expect(API).toContain('"documents_view","documents_download"');
    expect(BUYER_UI).toContain('<option value="documents_view">Documents · View</option>');
    expect(BUYER_UI).toContain('<option value="documents_download">Documents · Download</option>');
    expect(APP).toContain("get<{documents?:AnyRecord[]}>('/buyer/documents')");
    expect(APP).toContain("Shared documents");
    expect(APP).toContain("canDownload===true");
  });
});
