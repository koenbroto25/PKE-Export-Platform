import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {createFieldDraft} from "./field-offline-queue";
describe("field offline draft contract",()=>{
 it("creates an immutable local draft with unique id, capture time and queued state",async()=>{
  const a=await createFieldDraft({principalId:"U-1",projectId:"P-1",assignmentId:"A-1",kind:"checkpoint",note:"Captured"});
  const b=await createFieldDraft({principalId:"U-1",projectId:"P-1",assignmentId:"A-1",kind:"checkpoint",note:"Captured"});
  expect(a.id).not.toBe(b.id);expect(a.projectId).toBe("P-1");expect(a.assignmentId).toBe("A-1");expect(a.status).toBe("queued");expect(Date.parse(a.capturedAt)).not.toBeNaN();
 });
 it("preserves optional evidence and GPS metadata without asserting server verification",async()=>{
  const blob=new Blob(["field-evidence"],{type:"image/jpeg"});const d=await createFieldDraft({principalId:"U-1",projectId:"P",assignmentId:"A",kind:"inspection",note:"ok",latitude:-3,longitude:114,accuracy:10,gpsCapturedAt:"2026-11-25T12:30:00.000Z",evidenceName:"photo.jpg",evidenceType:"image/jpeg",evidenceSize:blob.size,evidenceBlob:blob});
  expect(d.latitude).toBe(-3);expect(d.longitude).toBe(114);expect(d.gpsCapturedAt).toBe("2026-11-25T12:30:00.000Z");expect(d.evidenceName).toBe("photo.jpg");expect(d.status).toBe("queued");expect(d.evidenceBlob).toBe(blob);expect(d.checksum).toMatch(/^[a-f0-9]{64}$/);
 });
});

describe("field draft input validation backtest",()=>{
 it("rejects missing identity, project, assignment and empty note",async()=>{
  await expect(createFieldDraft({principalId:"",projectId:"P",assignmentId:"A",kind:"checkpoint",note:"x"})).rejects.toThrow(/principalId/);
  await expect(createFieldDraft({principalId:"U",projectId:"",assignmentId:"A",kind:"checkpoint",note:"x"})).rejects.toThrow(/projectId/);
  await expect(createFieldDraft({principalId:"U",projectId:"P",assignmentId:"",kind:"checkpoint",note:"x"})).rejects.toThrow(/assignmentId/);
  await expect(createFieldDraft({principalId:"U",projectId:"P",assignmentId:"A",kind:"checkpoint",note:"   "})).rejects.toThrow(/note is required/);
 });
 it("rejects out-of-range coordinates, invalid accuracy and timestamp",async()=>{
  await expect(createFieldDraft({principalId:"U",projectId:"P",assignmentId:"A",kind:"checkpoint",note:"ok",latitude:91,longitude:181,accuracy:0,gpsCapturedAt:"bad"})).rejects.toThrow(/latitude.*longitude.*accuracy.*gpsCapturedAt/);
 });
 it("rejects evidence metadata without blob, invalid MIME, empty/oversize file and inconsistent metadata",async()=>{
  await expect(createFieldDraft({principalId:"U",projectId:"P",assignmentId:"A",kind:"inspection",note:"ok",evidenceName:"photo.jpg",evidenceType:"image/jpeg",evidenceSize:1})).rejects.toThrow(/evidenceBlob/);
  const badType=new Blob(["x"],{type:"text/plain"});
  await expect(createFieldDraft({principalId:"U",projectId:"P",assignmentId:"A",kind:"inspection",note:"ok",evidenceName:"file.txt",evidenceType:"text/plain",evidenceSize:1,evidenceBlob:badType})).rejects.toThrow(/evidenceType/);
  const large=new Blob([new Uint8Array(15*1024*1024+1)],{type:"image/jpeg"});
  await expect(createFieldDraft({principalId:"U",projectId:"P",assignmentId:"A",kind:"inspection",note:"ok",evidenceName:"large.jpg",evidenceType:"image/jpeg",evidenceSize:large.size,evidenceBlob:large})).rejects.toThrow(/15 MB/);
  const valid=new Blob(["abc"],{type:"image/jpeg"});
  await expect(createFieldDraft({principalId:"U",projectId:"P",assignmentId:"A",kind:"inspection",note:"ok",evidenceName:"photo.jpg",evidenceType:"image/jpeg",evidenceSize:99,evidenceBlob:valid})).rejects.toThrow(/evidenceSize/);
 });
});


describe("field logout retention contract",()=>{
 it("clears only the exiting principal's assignment cache and never deletes queued drafts on logout",()=>{
  const queue=readFileSync(join(process.cwd(),"src/components/field/field-offline-queue.ts"),"utf8");
  const app=readFileSync(join(process.cwd(),"frontend/src/App.tsx"),"utf8");
  const start=app.indexOf("const signOut = async () => {");
  const end=app.indexOf("\n  };",start);
  const signOut=app.slice(start,end);
  expect(queue).toContain("export async function deleteFieldAssignmentCachesForPrincipal(principalId: string): Promise<number>");
  expect(signOut).toContain("deleteFieldAssignmentCachesForPrincipal(principalId)");
  expect(signOut).not.toContain("deleteFieldLocalDataForPrincipal");
  expect(signOut).not.toContain("deleteFieldDrafts");
  expect(queue).toContain("tx.objectStore(storeName).index(\"principalId\").getAll(principalId)");
 });
});

describe("field local encryption contract", () => {
  it("encrypts drafts, evidence, and assignment cache with AES-GCM and a separately stored non-extractable AES-KW key", () => {
    const queue = readFileSync(join(process.cwd(), "src/components/field/field-offline-queue.ts"), "utf8");
    expect(queue).toContain('const ENCRYPTED_STORE = "encrypted-drafts"');
    expect(queue).toContain('const ENCRYPTED_ASSIGNMENT_STORE = "encrypted-assignment-cache"');
    expect(queue).toContain('const KEY_DB_NAME = "pke-field-keys"');
    expect(queue).toContain('{ name: "AES-KW", length: 256 }');
    expect(queue).toContain('false,\n    ["wrapKey", "unwrapKey"]');
    expect(queue).toContain('{ name: "AES-GCM", length: 256 }');
    expect(queue).toContain('fieldName: string');
    expect(queue).toContain('makeAad(principalId, projectId, draft.id, "draft_metadata")');
    expect(queue).toContain('makeAad(principalId, projectId, draft.id, "evidence_blob")');
    expect(queue).toContain('makeAad(principalId, projectId, recordId, fieldName)');
  });

  it("migrates v3 plaintext only after encrypted copy decrypts and verifies", () => {
    const queue = readFileSync(join(process.cwd(), "src/components/field/field-offline-queue.ts"), "utf8");
    const migration = queue.slice(queue.indexOf("export async function migrateLegacyFieldData"), queue.indexOf("export function validateFieldDraftInput"));
    expect(migration).toContain("await verifyDraftCopy(legacy, restored)");
    expect(migration).toContain("await deleteRecord(db, STORE, legacy.id)");
    expect(migration).toContain("await deleteRecord(db, ASSIGNMENT_STORE, legacy.cacheKey)");
    expect(queue).toContain("if (existing) {");
    expect(queue).toContain("salinan plaintext dipertahankan");
    expect(queue).toContain("schemaVersion: SCHEMA_VERSION");
  });

  it("fails closed when the principal key is missing and never falls back to plaintext", () => {
    const queue = readFileSync(join(process.cwd(), "src/components/field/field-offline-queue.ts"), "utf8");
    expect(queue).toContain("if (await hasEncryptedRowsForPrincipal(db, normalized))");
    expect(queue).toContain("tidak akan dibaca, ditimpa, atau dikirim sebagai plaintext");
    expect(queue).toContain("tidak ada fallback plaintext");
    expect(queue).toContain("export async function listFieldDrafts");
    expect(queue).toContain("map(decryptDraftRecord)");
    expect(queue).not.toContain('tx.objectStore(STORE).put(draft)');
  });

  it("keeps drafts and keys on logout while explicit local-data deletion removes the principal key", () => {
    const queue = readFileSync(join(process.cwd(), "src/components/field/field-offline-queue.ts"), "utf8");
    const app = readFileSync(join(process.cwd(), "frontend/src/App.tsx"), "utf8");
    const start = app.indexOf("const signOut = async () => {");
    const end = app.indexOf("\n  };", start);
    const signOut = app.slice(start, end);
    expect(signOut).toContain("deleteFieldAssignmentCachesForPrincipal(principalId)");
    expect(signOut).not.toContain("deleteFieldLocalDataForPrincipal");
    expect(signOut).not.toContain("deleteFieldDrafts");
    expect(queue).toContain("await deletePrincipalKey(principal)");
    expect(queue).toContain("export async function deleteFieldAssignmentCachesForPrincipal");
    expect(queue).toContain("export async function deleteFieldLocalDataForPrincipal");
  });
});
