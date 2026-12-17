# Role Dashboard Coverage, Export Cross-check, Open-source Strategy & Field Readiness

**Date:** 25 November 2026  
**Branch:** `p20/platform-continuation-20261123`  
**Status:** Assessment baseline; UX-00–03 source/CI checkpoint is not operational acceptance.

## 1. Dashboard coverage

Dashboard quality is judged by whether the role can answer: **What is my scope? What requires action now? What is blocked/overdue? Who owns the next step? What evidence supports the status?** A shared role-aware landing/navigation framework is foundational, but does not replace task-specific operational dashboards.

| Persona | Required dashboard | Current coverage assessment | Priority gaps |
|---|---|---|---|
| Platform Admin | Control Tower | Foundation | user/identity governance, integrations/source health, audit, provider rights, system-wide risk |
| Project Admin | Project Admin cockpit | Foundation | provisioning queue, PM appointment, project access, master-data governance |
| PM | Project 360 | Foundation/partial | critical path, exception ownership, readiness gates, shipment reconciliation, milestone hand-offs |
| Procurement/Contract | Supply & Contract | Partial | demand vs supply, supplier commitment, PO/contract amendments, risk/variance |
| PKS/Production | Production & Quality | Partial | production batches, yield, packing, QA release/hold, lot genealogy |
| QC/Lab | Quality | Partial | sample custody, test status, spec variance, release decision, evidence |
| Warehouse | Warehouse/Inventory | Partial | lot/bin/custody, stock states, receiving, reservation, pick/dispatch, reconciliation |
| Dispatcher/Transport | Dispatch board | Partial | assignment, truck/driver, route/ETA, checkpoint, delay, deviation, POD |
| Driver/Transporter | Driver task portal | Partial | assignment-only tasks, safe checklist, offline capture, sync state, proof |
| Checker/Field | Field task workspace | Partial | assignment scope, evidence capture, review queue, discrepancy, independent confirmation |
| Master of Loading/Port | Port & Loading | Partial | terminal/berth readiness, loading shift, tally, survey, downtime, quantity variance |
| Shipping/Marine | Shipment 360 | Partial | vessel nomination, voyage, port call, ETA/AIS freshness, departure evidence |
| Compliance/Document | Export Document Center | Partial | document completeness/version compare, legal source, readiness, missing/invalid, owner |
| Finance | Finance & Settlement | Partial | RAB/commitment/obligation/invoice/payment/paid/FX/settlement distinction, reconciliation |
| Buyer | Buyer Portal | Partial/restricted | only granted shipment, milestones, quantity, document view, acknowledgement |
| Supplier/PKS | Supplier Portal | Partial/restricted | assigned orders, submissions, quality/quantity, shipment updates |
| Auditor | Audit & Evidence | Partial | read-only evidence chain, audit timeline, discrepancy resolution history |
| Viewer | Read-only overview | Partial | scope, freshness and clearly defined no-action access |
| Funder | Restricted projection | Deliberately limited | only approved financial projection and visibility grants |

**Conclusion:** UX-00–03 provides role-aware discovery and dashboard foundation, not complete dashboards. Most domain personas remain **PARTIAL**. No role is certified for complete operational task performance until the required workflows are validated end-to-end.

## 2. Dashboard design requirements

Every dashboard must include, where supported by authoritative data:
- scope/Project and role context;
- actionable queue (not just counts);
- overdue, blocked, mismatch and missing-evidence exceptions;
- owner, due date, next safe action;
- status source and freshness;
- drill-down to transaction/evidence/audit;
- filters and pagination;
- no false zero when data is unavailable;
- permission-filtered metrics and actions;
- mobile layout for field personas.

## 3. Shipment/export cross-check architecture

Use five distinct evidence/context layers:

1. **Tier 1 transaction evidence:** approved contract/amendment, supplier commitment, verified weighbridge, warehouse receipt and lot, QA/COA, packing/loading tally, survey, shipping instruction, B/L, invoice, packing list, PEB/NPE, COO, permits, levy/payment and buyer acceptance where applicable.
2. **Tier 2 official/reference evidence:** DJBC/INSW, Kemendag/BPDP, BPS, official port/terminal authority, vessel registry, licensed AIS source.
3. **Tier 3 open/public context:** OSM road/geometry, route engine, public aggregate trade data and secondary context. This may flag anomalies; it cannot verify an individual shipment.
4. **Counterparty/independent evidence:** buyer, supplier, transporter, terminal, surveyor, bank and signed/verified documents.
5. **Cross-check engine:** field-level comparisons, unit/basis normalization, tolerances and variance; states MATCH, MISMATCH, MISSING, STALE, UNVERIFIED, EXTERNAL CONFIRMATION PENDING; reviewer, owner, due date, resolution, source, version and audit.

Compare the full chain: contract/quantity/value → producer/facility/capacity → production/quality → lot/warehouse received/available/held/reserved → truck/tare/gross/net/checkpoints → port/weighbridge/tally → loading/survey → vessel/B-L → invoice/packing list → PEB/NPE/COO/permit → destination/settlement. Conflicts must not be auto-overwritten.

## 4. Open-source support recommendation

Recommended initial toolkit:
- **OpenStreetMap:** roads, geospatial features and proximity. Respect ODbL attribution and assess database-sharing obligations before redistributing derived/cached data.
- **OSRM:** self-hosted routing, distance/time matrices and map matching; output remains advisory until PKE truck restrictions and verified road constraints are modeled.
- **QGIS/PostGIS:** spatial QA, duplicate/coordinate checks, port/PKS proximity and route review.
- **UN Comtrade:** aggregate/historical HS/partner/period statistics only, not shipment verification.
- **Tesseract OCR/OpenRefine:** optional local document extraction/data-cleaning; confidence and human review required.

Do not activate multiple route engines at once. Benchmark OSRM first; evaluate GraphHopper only if its profile/licensing/feature fit is materially better.

## 5. Indonesian export process verification boundary

The platform should represent the documented export sequence and evidence milestones (PEB submission, regulatory/Lartas validation where applicable, customs document/physical review, NPE, loading, departure). The authority remains the official customs/INSW source. Public aggregate datasets and open-source context are not substitutes for official shipment-level acceptance.

## 6. Field-operational gap priorities

### S0 — before declaring field-ready
- identity- and assignment-bound mobile task access;
- durable offline queue, idempotent sync and explicit conflict/rejection states;
- evidence capture/upload, checksum and server receipt;
- GPS accuracy/permission states and trusted timestamp;
- Project/assignment isolation, logout cache cleanup and secure storage policy;
- shipment/Project export reconciliation with evidence drill-down;
- shipment document readiness and version comparison;
- live API/RLS negative tests and device/browser UAT.

### S1 — operational completeness
- production/packing/quality and lot genealogy;
- warehouse scan-first receive/move/pick/dispatch and custody;
- dispatch board and truck/driver/route/ETA/checkpoint/deviation/POD;
- port/terminal/loading shift/tally/survey/downtime/actual quantity;
- vessel nomination/port call and authorized AIS freshness;
- Finance cross-check and settlement status semantics;
- buyer/supplier scoped portals.

### S2 — intelligence and control
- integration/source health and freshness dashboard;
- public/open-data provenance and licensing controls;
- portfolio KPI/reporting, exception prioritization and audit intelligence.

## 7. UX-04A current implementation checkpoint

The current branch includes a local draft-capture workspace, GPS capture states, image validation, IndexedDB Blob retention, checksum and principal/project-filtered draft display. It is **local-only**. Assignment membership validation, server sync, upload, conflict resolution, secure cache lifecycle, barcode/QR, API/RLS tests and field UAT remain open. Refer to `docs/UX/UX-04A_Field_Mobile_Offline_Implementation_Checkpoint.md`.

## 8. Readiness conclusion

- Role dashboard coverage: **PARTIAL**.
- Export cross-check engine: **PARTIAL / DESIGN REQUIRED**.
- Open-source support: **RECOMMENDED, ADVISORY ONLY**.
- Field readiness: **NOT PASS**.
- UX-04A local draft capture: **IMPLEMENTED IN SOURCE; CI PENDING ON CURRENT HEAD**.
- Vercel deployment: **SKIPPED BY INSTRUCTION**.
- Production database/migrations: **UNCHANGED**.


## 9. Current-head verification addendum (25 November 2026)

Direct source audit at head `4259bb231d2ea83b11d179b7feb1fe0a28dacb4d` confirms the field workspace is local-only: manual Project/Assignment context, local IndexedDB drafts, optional GPS, locally selected evidence Blob/checksum, and a connectivity display. The SyncEngine does not call a server API. Assignment validation, server receipt, upload, idempotent sync, conflict handling, cache cleanup, QR/barcode and live API/RLS/mobile UAT are absent or unverified. Current-head CI is not verified in this audit. Accordingly field readiness remains **NOT PASS**, not merely pending UI polish.


## 10. Field capture active-frontend implementation update (25 November 2026)

A role-scoped `/field` page is now integrated in the active Vite frontend and the navigation label is **Field Capture (Offline)**. It reads authorized work items from the Project API, supports local note/GPS/photo capture, IndexedDB persistence and local draft deletion. It does not upload or sync. The page's current CI build/typecheck passed at commit `673a18ea9e3b6af4576eace9e0ba5076d3419fdf` (run `45619713863`). Field readiness remains **NOT PASS** until server sync, upload integrity/receipt, conflict handling, cache security, API/RLS negative tests and mobile UAT are completed.


## 11. UX-05 cross-check engine implementation slice

A pure advisory cross-check core is now in `src/export-crosscheck.ts`, with unit contracts for normalized quantities, tolerance, text/date comparison, missing values, freshness, unverified/pending sources and unknown units. CI passed on commit `eb3f41ea3cbc35be1d3a72d93c248dc1ed846714` (run `45620358296`). This is not yet connected to Project transaction data or a dashboard; export cross-check remains **PARTIAL / ADVISORY CORE ONLY**.


## 12. Field Capture discoverability

Field Manager dashboard now includes a direct link to `/field`. This is navigation only; API authorization remains authoritative. Commit `f574325b5f479c93e85303921d46b58c7d74d66a` passed CI run `45620774343`. Dashboard operational completeness remains partial.


## 13. UX-04A offline task context

Field Capture now has principal/Project-keyed cached task context with stale-cache fallback after API failure, timestamped GPS, local draft cleanup and operational-role route gating. CI passed on `5dff10d9e6bb6f37aa0e744a009816240cdad17a` (run `45622309215`). Cache/evidence are unencrypted browser IndexedDB; stale permission and offline validation risks remain. Server sync/upload/conflict and field UAT are still blockers.


## 14. Frontend loading/performance slice

Workspace route modules are lazy-loaded and vendor chunks are separated in the active JS Vite config. Build passed at commit `cd8ef51287149bcbb08f72fa7bdc4e578e761584` (run `45623037899`), with main bundle about 220 kB / 50.48 kB gzip, React/vendor about 263 kB / 83.57 kB gzip and Field Capture about 12.2 kB / 4.28 kB gzip. No >500 kB chunk warning. Deployment and field-device performance are unverified.


## 15. Synthetic export backtest & dashboard navigation audit (25 November 2026)

- **51 scenario catalog entries** cover role/persona, all 12 export milestones, and READY/BLOCKED/REVIEW outcomes.
- **36 transaction-shaped synthetic fixtures** exercise realistic shipment data across contract, supplier, production, QA, stock/lot, allocation, transport, port, approved shipment quantity, tally/survey, vessel/AIS, document completeness/expiry, customs and settlement/FX.
- Shipment loading reconciliation compares approved shipment quantity + tally + survey pairwise, not only tally vs survey. Partial shipment can be READY when shipment-level quantities and available stock/allocation agree; the full contract balance remains outstanding rather than falsely forcing each shipment to equal contract quantity.
- Hard blockers (invalid/negative quantities, bad synthetic scope, missing required documents, invalid FX/currency, QA reject/hold, stock shortage, customs reject, invalid/incomplete traceability) fail closed. Freshness/uncertainty states are stale/unverified/pending and cannot be READY.
- Role-dashboard shortcut regression checks every distinct declared route path (21) against the router. Persona catalog coverage maps simulation personas to role metadata.
- Latest CI evidence: **58 files / 593 tests PASS**, run 45635701502, commit c848e8083229b4f62174bbc5d4bfe33676d48d87.

**Important limitation:** synthetic backtest logic and navigation regression do not certify all role dashboards operationally complete. Current dashboard metadata itself records partial/absent task-specific views (production yield, QC sample/lineage, dispatch board, driver offline sync, loading shift/tally/sign-off, terminal confirmations, AIS source freshness, buyer/supplier scoped detail, settlement reconciliation, audit evidence drilldown). Those remain UX implementation and real-device/permissioned UAT gaps.

## 16. UX acceptance next work (backtest-informed)

1. **UX-04A Field:** server-side assignment validation, upload receipt/checksum, idempotent sync, conflict/rejection recovery, cache secure lifecycle, QR/barcode and mobile-device UAT.
2. **UX-04B Production & QA:** batch/yield/packing dashboard, sample custody and QC trend, independent release/hold, lot genealogy.
3. **UX-04C Warehouse & Transport:** scan-first custody, stock available/hold/reserved, dispatch board, capacity/route/ETA, checkpoint/POD, trip exception queue.
4. **UX-04D Port & Loading:** terminal/berth acceptance, shift/equipment/downtime, approved shipment quantity vs tally/survey, discrepancy owner and independent sign-off.
5. **UX-05 Export cross-check:** wire the pure cross-check engine to transaction evidence, show source/freshness/version, field-level differences, reviewer/owner, resolution/audit trail; preserve advisory vs authoritative boundaries.
6. **UX-06 Official integrations:** permission/licensing, provider-health, rate-limit, freshness and unavailable-state backtests; no public/open data may silently verify shipment-level facts.
7. **UX-07 Dashboard intelligence:** actionable queues by role, overdue/blocked/missing, owner and next action, no false zero, evidence drill-down and cross-role hand-off visibility.

Current field readiness remains NOT PASS; dashboard coverage PARTIAL; cross-check ADVISORY CORE ONLY. Do not claim production-ready from simulation CI.


## 17. Latest synthetic backtest and UX navigation gate

The branch's simulation CI checkpoint passed **58 test files / 594 tests** at commit `7736c098e3c51ef0c57d865d6d6b8ed16820c160` (run `45636285698`). The suite validates 51 scenario catalog cases, 36 transaction fixtures, fail-closed gates, persona-to-role metadata mapping and all dashboard shortcut paths against the frontend router. A further explicit exact-fixture-count and critical exception assertion was committed after this checkpoint and is awaiting CI.

This is a regression gate for source logic and navigation. It does not replace user task UAT, mobile/offline device testing, server sync/API authorization testing or role-specific dashboard completion.


## 18. Final checkpoint for current backtest slice

Current branch checkpoint `989f002826d0ec582d9cd72735b6ea021f3c147c`: CI run `45637092523` passed **58 files / 595 tests**. The 51-scenario catalog has 1 READY baseline, 24 BLOCKED cases and 26 REVIEW cases. The 36 transaction fixtures and all critical exception assertions pass. All role-dashboard shortcut routes resolve, and every catalog persona has role metadata. The simulation slice is green; operational UX gaps in Sections 15–16 remain open and are not cleared by this test suite.


## 19. Current-source reconciliation — 17 December 2026

This section supersedes earlier statements in Sections 15–18 that described Field Capture server sync/upload as not yet implemented. The active frontend now contains authenticated assignment revalidation, private evidence upload/checksum verification, idempotent server submission, receipt status, conflict/retry states and server maker-checker review controls. The current detailed correction is recorded in docs/UX/UX-04A_Field_Mobile_Offline_Implementation_Checkpoint.md.

The current Role Dashboard source contains 40 role metadata entries and the app shell has 26 top-level navigation entries; dashboard role shortcut destinations are checked against the app route/page map. This improves source coverage but does not change the status of the full dynamic role × route × action / API / RLS matrix.

The 17 December UX revision also hardens dashboard/Admin/PM/People & Work/My Work metric states so missing, failed, malformed or incomplete data does not appear as a verified zero. PM quantitative progress bars are rendered only when all required numeric quantity fields are present and status is verified.

**Updated disposition:**
- Role dashboard/navigation source coverage: IMPLEMENTED; runtime role × route × action acceptance remains PARTIAL.
- Export cross-check: ADVISORY CORE ONLY; requires live transaction evidence linkage and owner/reviewer resolution.
- Field Capture server sync/review source: IMPLEMENTED; actual field/mobile/offline-restart/weak-network acceptance remains NOT PASS.
- Local field evidence privacy: IndexedDB is not encrypted in current source and logout does not automatically clear local drafts; shared-device retention policy/security acceptance remains open.
- Overall product UX readiness remains PARTIAL until the P0 evidence requirements in docs/ux/UX-REVISION_EXECUTION_AUDIT_2026-12-17.md pass.


## 20. Responsive acceptance evidence — 18 December 2026

At exact main commit `d9f4e3c0886a87e1351420f74009cba7e0d213a6):
- 320 px horizontal overflow in the Dashboard/Admin header was corrected by wrapping the topbar below 400 px and bounding the Project context selector.
- PM Work Queue reason input and action touch targets were raised from below 40 px at 768 px to a 44 px minimum through the 820 px breakpoint.
- Phase N contract suite and full source suite passed; sandbox repeat: 145 files / 1,271 assertions PASS.
- Backend/frontend typecheck and frontend production build passed.
- Unit Tests #5855 and Dependency Audit Evidence #4196 passed at exact HEAD.
- Loopback Manual Trial browser acceptance passed the 42-role dashboard render and synthetic operational journeys; it is not a substitute for live Neon Auth users or server/API/RLS authorization proof.

The current revision improves responsive usability but does not close Field Capture device/offline restart/weak-network acceptance or local IndexedDB privacy. Overall UX remains PARTIAL / NOT RELEASE-READY pending live role/action UAT, API/RLS negative tests, human keyboard/screen-reader walkthrough and outstanding operational data integrations.


## 21. Admin, People and PM Project 360 responsive acceptance — 18 December 2026

At exact main commit `c16caa5bdf0edb28287b3daf0f52daca8445a811`, Manual Trial browser acceptance now checks full Admin Control Center, People Directory/Person 360 and PM Project 360 at 320/360/375/390/414/768 px, in addition to existing Dashboard/Work Overview/Work Queue assertions. The PM lifecycle disclosure is expanded before stage-card geometry checks. All responsive layout assertions passed in Unit Tests #5863.

Dependency Audit Evidence #4204 also passed. The backend and frontend build/typecheck, Docker build, synthetic role/portal journeys and private-storage checksum round-trip all passed. This is automated browser evidence under synthetic in-memory personas, not human accessibility sign-off or live Neon/Auth/RLS acceptance. Overall UX remains PARTIAL pending live route/action and API/RLS tests, device/offline field acceptance, local evidence retention/privacy and operational-source integration gaps.
