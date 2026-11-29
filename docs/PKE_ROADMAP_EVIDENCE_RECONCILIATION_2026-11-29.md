# PKE Roadmap & Work Evidence Reconciliation
**Reconciliation date:** 2026-11-29  
**Repository:** koenbroto25/PKE-Export-Platform  
**Branch:** p20/pm-appointment-first-20261126  
**PR:** #20 — OPEN / UNMERGED  
**Authority:** Detailed evidence index. This document is not permission to merge, release, deploy, or modify Production.

## 1. Documentation governance
- `PKE_P03_PLAN.md` is the master roadmap and decision/status source of truth.
- This mapping is the detailed evidence index. Any new work package, scope change, gap, blocker, acceptance rule, or status change must first be reflected in the master plan, then here and in relevant technical reports.
- Each package must state: unique ID, scope/objective, dependencies, implementation location, safety boundary, acceptance criteria, evidence, status, gaps/owner/dependency, next action.
- Status vocabulary: PLANNED, IN PROGRESS, PARTIAL, BLOCKED, VERIFIED, ACCEPTED, DEFERRED, NOT IN SCOPE. VERIFIED requires reproducible evidence. ACCEPTED additionally requires the necessary owner/manual acceptance. Code existence alone is not evidence of completion.
- Offline CI contract PASS must remain distinct from live integration/manual acceptance. Do not claim PASS without evidence.
- Guardrails: Vercel skipped; Production Neon read-only; no merge, release, deployment, migration or Production writes without explicit authorization.

## 2. Current repository/release checkpoint
- PR #20: OPEN, UNMERGED; last recorded state clean/mergeable. Source head at reconciliation: `1a618e2221576097c618bd0a53113c86b9073aca` (verify before execution).
- Base: `p20/platform-continuation-20261123`.
- Neon Production: `br-damp-shape-b3xlh4nr`, Migration 110 / 71 ledger rows. Read-only.
- Neon UAT: `br-winter-butterfly-b3tnsao9`, Migration 117 / 117 ledger rows. No writes in this reconciliation.
- Vercel explicitly SKIPPED; no deploy/retry/promote/rollback/config actions.
- Existing CI evidence is commit-specific. This docs commit requires fresh exact-head checks before calling the current head green.

## 3. Work and evidence reconciliation

| Work package | Implemented/evidence | Status | Gap / next action |
|---|---|---|---|
| P20–P27 consolidated continuation | PM appointment-first; migrations 113–117 UAT; Field Capture sync/review; authenticated upload proxy; server-side presign/PUT, validation/checksum/cleanup contracts; role-gated review UI; CI and UAT evidence recorded in PR #20 | Implemented; live acceptance varies | Re-audit exact source and UAT evidence; browser/mobile role acceptance still open |
| P30 CI recovery | Workflow fixes and offline tests/contracts; API/backend/frontend checks and Docker build in CI | Verified on recorded SHAs | Recheck latest exact SHA; never reuse stale run evidence |
| P31 Field Capture storage | Private bucket, RLS/grants/constraints, presign generation, upload proxy, MIME/size/SHA validation contracts | Partial | Live signed PUT→HEAD/GET→checksum→cleanup and browser/offline sync not proven; bucket was previously empty |
| P32 operational E2E | Offline lifecycle/integration contracts, synthetic backtests, traceability and chaos/recovery tests | Partial | Live browser/API→Neon→storage multi-role E2E |
| P33 role UX | Offline permissions, dashboard-source coverage, navigation, readiness/vertical-slice matrices | Partial | Real browser/mobile role acceptance, correction/handoff and task completion/usability |
| P34 AI | 30-case offline benchmark fixture, including 10 injection cases; abstention/forbidden-claim/source-scope contracts | Partial | Live model scoring, calibration, human adjudication, runtime injection resilience and source fidelity |
| P35 recovery | Current clone/snapshot parity rehearsal; 175 public tables; ledger 71/latest 110; RLS/core counts; cleanup inventory | Verified in recorded checkpoint | Reconfirm only if recovery plan changes; no Production operation authorized |
| Phase E1 dataset | Deterministic seed; linked three-project scenarios; validator; lifecycle fields and tests | Implemented in offline scope | Broaden coverage; does not prove live API/UI workflow |
| Phase E2/E3 lifecycle engine | Deterministic 12-stage lifecycle, fail-closed dependency propagation/invalidation, tests | Implemented in offline scope | Bind only to isolated simulation APIs; live acceptance remains gap |
| Phase F role backtest | Synthetic role coverage/backtest modules and tests | Implemented in offline scope | Reconcile active role catalog; prove live dashboard/permission/task coverage |
| Phase G chaos/recovery | Fault/recovery backtest modules and tests | Implemented in offline scope | Align scenario set with real business exceptions; live workflow gap |
| Phase H offline AI evaluation | Offline AI benchmark fixtures and tests | Implemented in offline scope | Live provider/model evaluation and human adjudication |
| Phase I traceability | Synthetic traceability test modules | Implemented in offline scope | Live event/data provenance proof |
| Phase J full-process backtest | Offline full-process backtest test modules | Implemented in offline scope | Exercise complete isolated simulation API/UI, not real/UAT data |
| P36 Simulation & Training Center | Owner-approved scope documented in master plan | Planned / not complete | P36-A full source/role/dashboard/route/permission/API/test/isolation audit first |

## 4. Existing Manual Trial Mode — preliminary findings only
Known source files: `src/demo/mode.ts`, `src/demo/auth.ts`, `src/demo/routes.ts`, `src/demo/store.ts`, `src/demo/server.ts`, `src/demo/release-mode.guard.test.ts`, and `scripts/START_PKE_MANUAL_TRIAL.ps1`.

Preliminary characteristics from source snippets retrieved:
- `PKE_MANUAL_TRIAL_MODE` env flag; disabled by default.
- Blocks production mode; requires development/test and loopback host.
- Demo server states it does not initialize Neon/PostgreSQL/Auth/storage/external providers.
- In-memory deterministic seed; current DemoRole list has seven personas: admin, PM, finance, buyer, supplier, warehouse, viewer.
- Demo-specific token/session and permissions; reset is demo-admin gated.
- Explicit unsupported feature responses exist (501).
- This is not a complete simulation center. P36-A full audit is still required: route coverage, actual active role catalog, dashboards/pages, permissions, API coverage/unsupported routes, data/reset behavior, test inventory and isolation negatives.

## 5. P36 scope and dependency order
P36 is owner-confirmed priority for both manual feature testing/backtesting and employee training/onboarding.
1. **P36-A Audit:** inventory demo mode, active roles, dashboards/routes, APIs/features, existing tests and gaps; publish role×dashboard×permission×feature×scenario matrix.
2. **P36-B Isolation design:** choose isolated persistence/auth boundary; prove no cross-SIM/REAL access or writes. Do not seed shared UAT/real tables without explicit target and safety proof.
3. **P36-C Personas/access:** synthetic identities for every active role; no Production Auth accounts or authentication bypass.
4. **P36-D Scenario engine:** linked deterministic dataset, catalog, versioned seed, reset/reseed and invariants.
5. **P36-E Manual Test Center:** environment badge, authorized persona selection, scenario setup, exploratory testing, scoped reset.
6. **P36-F Training Center:** role learning paths, task instructions, hints, evaluator, progress, trainer console and safe role switching.
7. **P36-G Acceptance matrix:** role×dashboard×workflow×permission×scenario and cross-role handoffs.
8. **P36-H Safety/recovery:** isolation, permission boundaries, reset, side-effect suppression, recovery and SIM/REAL-mixing tests.
9. **P36-I Documentation:** trainer/user playbooks, acceptance checklist, evidence ledger and handover.

## 6. Live acceptance gaps (must remain open until proven)
- P31: real object-storage HTTP transfer and checksum round-trip.
- P32: live browser/API→Neon→storage lifecycle.
- P33: live multi-role browser/mobile task acceptance.
- P34: live AI model scoring/calibration and human adjudication.
- External: AIS/provider licensing and bank/payment execution integration.
- P36: full Simulation/Training Center implementation, isolation proof and owner manual acceptance.
These are capability, provider, or human acceptance dependencies—not automatically test failures.

## 7. Evidence/document index
- Master plan: `PKE_P03_PLAN.md`.
- PR #20 description: consolidated P20–P27, P30 and P31–P35 evidence/release checkpoint.
- E1 dataset: `docs/ux/PHASE_E1_UNIFIED_SYNTHETIC_OPERATIONAL_DATASET_2026-11-26.md`.
- UX rebuilding master: `docs/PKE_UX_REBUILD_MASTER_SPEC.md`.
- UX source inventory/audits: `docs/audits/UX-00_SOURCE_INVENTORY_INITIAL_2026-11-26.md`, `UX-02_ROLE_NAVIGATION_PERMISSION_AUDIT_2026-11-26.md`, `UX-05_ROUTE_PAGE_INVENTORY_2026-11-26.md`, `UX-06_ACCESS_GATE_SOURCE_REVIEW_2026-11-26.md`.
- UX implementation reports: `docs/ux/UX-07_IMPLEMENTATION_REPORT_2026-11-26.md`, `UX-08_NEXT_PHASE_EXECUTION_REPORT_2026-11-26.md`, `UX-09_PHASE_A_DEPENDENCY_SUMMARY_CONTRACT_2026-11-26.md`, `UX-09_PHASE_B_DEPENDENCY_BACKTEST_2026-11-26.md`, `UX-10_PHASE_C_D_REVIEW_QUEUE_AI_BACKTEST_2026-11-26.md`.
- Status/changelog: `docs/IMPLEMENTATION_STATUS.md`, `docs/CHANGELOG_EXECUTION.md`.
- Role dashboard audit: `docs/audits/ROLE_DASHBOARD_IMPLEMENTATION_AUDIT_20261120.md`.
- Manual Trial Mode sources listed above; detailed P36-A audit pending.

## 8. Mandatory update protocol
**Before implementation:** read master plan and mapping; verify branch/head/PR; identify package, dependencies, acceptance and safety boundary; update documents if scope/gap changed.  
**During implementation:** record code paths, tests and evidence; separate contract from live/manual acceptance; stop before Production writes, merge/release or Vercel.  
**After implementation:** update master plan first, then mapping/evidence and changelog/checkpoint; verify exact SHA and exact-head CI; report verified facts and remaining gaps.

## 9. Immediate next action
**P36-A: full source/role/dashboard/route audit.** Deliver the complete coverage matrix and gap list. Document audit results and implementation plan in the master plan and this mapping before starting P36-B.
