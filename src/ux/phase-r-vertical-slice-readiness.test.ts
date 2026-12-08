import{describe,it,expect}from"vitest";
import{P27_VERTICAL_SLICES,p27VerticalSliceSummary}from"./phase-r-vertical-slice-readiness";
describe("P27 cross-role operational vertical-slice evidence",()=>{
 it("reports slice statuses without overstating full readiness",()=>{
  expect(p27VerticalSliceSummary()).toMatchObject({total:17,pass:4,partial:11,gap:0,blocked:0,outOfScope:2,allEvidencePresent:true});
  expect(P27_VERTICAL_SLICES.some(x=>x.status==="partial")).toBe(true);
 });
 it("marks appointment-first PM flow as UAT pass and Field Capture as partial while recording the implemented API/upload/review boundary",()=>{
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="pm-contract-project-portfolio")?.status).toBe("pass");
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="field-capture-server-acceptance")?.status).toBe("partial");
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="field-capture-server-acceptance")?.evidence).toMatch(/idempotently.*maker-checker/i);
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="field-capture-server-acceptance")?.evidence).toMatch(/assigned field_manager capture.*idempotent replay.*independent PM review/i);
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="field-capture-server-acceptance")?.evidence).toMatch(/private storage provider PUT\/HEAD\/GET SHA-256 round-trip also passes/i);
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="live-api-database-vertical-slice")?.status).toBe("partial");
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="live-api-database-vertical-slice")?.evidence).toMatch(/18\/18.*assigned Field Manager Field Capture/i);
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="pks-warehouse-receipt-to-lot")?.evidence).toMatch(/18\/18/);
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="transporter-driver-checkpoint-handoff")?.evidence).toMatch(/18\/18/);
 });
 it("does not claim port, customs, settlement or operational cross-document live E2E completion",()=>{
  for(const id of ["port-vessel-loading-tally","customs-permit-document-trace","quantity-cross-document-reconciliation","finance-obligation-cash-plan-reporting"])expect(P27_VERTICAL_SLICES.find(x=>x.id===id)?.status).toBe("partial");
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="pks-warehouse-receipt-to-lot")?.evidence).toMatch(/Production Migration 126 is now applied/i);
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="transporter-driver-checkpoint-handoff")?.evidence).toMatch(/Migrations 129\/130 are applied/i);
 });
 it("separates synthetic AIS capability from external provider licensing and bank execution",()=>{
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="ais-synthetic-feed-parser")?.status).toBe("pass");
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="ais-provider-license")?.status).toBe("out-of-scope");
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="funder-manual-trial-report-share")?.status).toBe("pass");
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="funder-production-share-schema")?.status).toBe("pass");
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="funder-production-share-schema")?.evidence).toMatch(/Migration 056 is applied/i);
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="funder-production-share-schema")?.evidence).toMatch(/14\/14/i);
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="ais-provider-license")?.evidence).toMatch(/external onboarding inputs/i);
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="external-bank-execution")?.status).toBe("out-of-scope");
  expect(P27_VERTICAL_SLICES.find(x=>x.id==="external-bank-execution")?.evidence).toMatch(/outside the approved PKE Finance scope/i);
 });
});
