# PKE UX Revision — Source Audit and Execution Status
**Audit date:** 17 December 2026  
**Repository:** koenbroto25/PKE-Export-Platform  
**Branch:** main  
**Audit mode:** current-source review, UI/API contract review and automated regression evidence. This is not a live Production, field-device or full assistive-technology acceptance.

## Executive status

The UX rebuild is materially implemented in the active frontend: role-aware navigation, a 40-role dashboard catalog, Admin Control Center, People & Work / Person 360, PM Control Tower, PM Project 360, operational pages, shared UX state components and Field Capture are present in source. The app currently has 47 React Router route declarations (including auth aliases and wildcard declarations) and 26 top-level navigation entries. The dashboard source has 40 role metadata entries; route destinations from the role metadata have been checked against the navigation/page map.

**Overall disposition: PARTIAL — source implementation is ahead of the older checkpoint documents, but product UX is not yet release-ready.** The current work closes several defects in truthful data states and mobile navigation. It does not substitute for the missing dynamic role × route × action matrix, actual device/assistive-technology checks, or cross-role operational acceptance.

## Audit method and scope

Reviewed current active frontend source for:
- App shell, navigation and route registration;
- project context and page/permission gating;
- Role Dashboard source loading and role metadata;
- Admin Control Center and People & Work;
- PM Portfolio Control Tower and PM Project 360;
- My Work task queue;
- Field Capture draft, upload, sync, receipt and review flow;
- shared UX primitives, dashboard styles and responsive breakpoints;
- existing Phase L/Phase N and Field Capture regression contracts.

The audit uses static source and existing automated tests. A successful client-side route render or contract test does not prove API authorization, RLS, actual external-provider status, field-device readiness or human usability.

## Coverage snapshot

| Surface | Source evidence | Current disposition |
|---|---|---|
| App routes | 47 route declarations, including auth routes and catch-all | Source inventory found |
| Top-level navigation | 26 navigation entries, filtered through visiblePageKeys | Implemented |
| Role dashboard catalog | 40 role metadata definitions | Implemented in source |
| Role dashboard destinations | 23 distinct role shortcut destinations checked against page map | Static link mapping passes |
| Permission boundary | RoleGuard, hasPageAccess, visiblePageKeys and project permissions used in navigation/routes | Source implemented; exhaustive runtime matrix open |
| Shared UX foundation | UXStateBadge, UXPanel, UXMetric, UXEmpty, UXError, UXFreshness, UXLoading, UXDenied, UXConflict, UXDisclosure, UXStepCard | Implemented; adoption consistency still partial |
| Responsive shell | Source breakpoints include 1180, 900, 820, 760, 700, 640 and 560 px | CSS exists; real-device validation open |
| Keyboard focus | Visible focus styles and semantic navigation controls in source | Source implemented; screen-reader/keyboard acceptance open |

## Current revision work completed

### 1. Truthful metrics and source states
- Admin Control Center: target progress is now considered verified only when target quantity, accepted actual quantity, remaining quantity and percentage are all present and finite. An unverified source no longer renders a zero-width progressbar or aria-valuenow=0.
- Admin Control Center: blocker totals are displayed only when workItems, blocked, overdue and unassigned fields are all present and finite. Otherwise the UI states that the blocker summary is not verified.
- People & Work: users/projects/work item/attention counts are now guarded by explicit loaded-and-valid states. API failure, loading or malformed payloads no longer render an empty array as a verified zero count.
- My Work: four task metrics (total, overdue, blocked, awaiting review) show an unknown marker while the task payload is loading, failed or invalid. Zero is reserved for a valid returned workItems array with no matching records.
- Role Dashboard PM portfolio: progress bars only render when the entire quantity summary is numeric and verified. Unknown progress is explicitly labelled; it is not drawn as a zero-width bar.
- Role Dashboard PM portfolio: project count, summary count and blocker totals require a valid PM portfolio payload. A missing/error payload no longer appears as an empty portfolio.
- Shared UXFreshness: malformed timestamps render as unavailable, not Invalid Date; a valid value is represented with a semantic time element.
- Admin People & Work date formatting: invalid timestamps fall back to an em dash rather than throwing during render.
- Field Capture single-draft sync: after a failed/conflicted retry, the notice now reads the latest persisted draft error rather than the stale pre-sync error object.

### 2. Navigation and mobile UX
- Main sidebar menu is now a labelled nav landmark with a stable ID.
- Mobile menu trigger exposes aria-controls and aria-expanded; close control is typed and has a clear label.
- Selecting a navigation item closes the mobile drawer.
- Project selector has an explicit accessible name even when its visual label is hidden at narrow widths.
- The topbar user identity no longer shows a decorative dropdown chevron with no corresponding action.
- Existing CSS preserves mobile sidebar behavior and 44 px targets for primary navigation controls; full 44 px minimum target coverage across every form/action is not yet verified.

### 3. Regression coverage added
- Phase L contracts cover Admin progress/blocker unknown states, malformed freshness, My Work pending/error metrics, Admin People & Work unknown states, invalid date fallback and PM portfolio progress/count states.
- Phase N contracts cover the mobile navigation landmark/drawer close behavior, Project selector accessible name and removal of the inert profile affordance.
- Field Capture review UI contract covers showing the latest persisted sync failure detail after retry.
- These tests are part of the repository's test suite. Exact-head CI outcome must be recorded from the run attached to the final commit before this audit is marked validated.

## UX phase disposition

| Phase | Scope | Current source state | Remaining acceptance / dependency |
|---|---|---|---|
| UX-00 | Source inventory and role-navigation audit | Static route, navigation and role metadata cross-check completed for current source | Produce exhaustive role × route × action × endpoint × project-scope matrix; execute dynamic direct-route, expired/revoked membership and API/RLS negative tests |
| UX-01 | Design system and app shell | Shared UX states, responsive shell, focus styles and navigation landmark implemented | Normalize all controls, contrast, labels, focus order, reduced motion and 320 px behavior; human keyboard and screen-reader review |
| UX-02 | Admin Control Center / People & Work | Admin portfolio, blocker, project progress, user directory and Person 360 components exist; unknown/zero defects fixed in this revision | Validate authoritative aggregation/freshness, Admin vs Project Admin permissions, API failures and end-to-end Admin tasks |
| UX-03 | PM Control Tower / Project 360 | Appointment portfolio, project details, progress/evidence/lifecycle/next-action surfaces exist | Production/QA/lab/port/loading/survey/voyage/finance sources are not all authoritative/available; schedule health must remain unknown without an approved dated baseline; cross-role PM workflow acceptance open |
| UX-04 | Core operational workspaces | Projects, contracts, work queue, workflow center, operations, warehouse, maritime, shipment and Field Capture routes exist | Field device/offline-restart/weak-network conflict and role/device E2E remain open; some production/quality/customs/loading/reconciliation integration gaps remain |
| UX-05 | Compliance, Finance and Accounting | Compliance, invoices, cash advances, FX, journals, reports and payment-instruction pages exist with permission contracts | Verify complete maker-checker and role action matrix, document expiry/review journeys, finance P07 boundaries and source freshness |
| UX-06 | Partner portals | Buyer, Supplier, Transporter, Warehouse and Funder surfaces and grant/identity boundaries exist | Complete partner identity/visibility/IDOR negative scenarios and human acceptance across all personas |
| UX-07 | Reporting and intelligence | Role dashboard KPIs, operational readiness, export cross-check and reports exist | Every KPI requires source, cut-off, status and verified provenance; external regulatory/market context must remain clearly advisory; complete report export and data-freshness acceptance |

## Field Capture: corrected implementation assessment

The older Field UX checkpoint described a local-only prototype. Current source now includes:
- IndexedDB v3 local drafts and assignment cache partitioned by principal and Project;
- offline cache timestamps and an explicit stale-assignment warning;
- task assignment revalidation at sync time;
- authenticated evidence upload, checksum/size verification and server receipt linkage;
- idempotent server submission and recoverable interrupted-sync states;
- conflict/failed statuses and maker-checker review UI.

This source progress is documented in docs/UX/UX-04A_Field_Mobile_Offline_Implementation_Checkpoint.md. Field/mobile readiness remains **NOT PASS** because real device tests, offline restart and weak-network fault injection are unproven, and the browser IndexedDB store is not encrypted. Logout currently does not automatically clear local drafts; do not silently delete unsynced evidence without an approved retention/data-loss policy.

## Open P0/P1 gates before UX release

### P0 — release blockers
1. Run the complete role × route × action matrix for platform admin, project admin, PM, project roles and partner identities. Test direct URLs, wrong Project, revoked/expired roles and multi-role overlap.
2. Run real browser viewport testing at 320, 360/375, 414, 768, 1024, 1280 and 1440 px for Dashboard, Admin Control Center, People & Work, PM Project 360, My Work and Field Capture.
3. Verify keyboard-only navigation, focus order, visible focus, modal/disclosure semantics, screen-reader names/status changes and high-contrast/contrast behavior.
4. Verify data freshness/provenance and unknown/partial/stale/error/zero states for every dashboard metric and summary source.
5. Complete Admin and PM critical journeys using real UAT identities: PM appointment, assign work, accept/reject evidence, blocker handling, Project switch, task completion and audit history.
6. Complete Field Capture offline/restart/weak-network/duplicate retry and local-data retention acceptance on mobile devices.
7. Validate all critical writes and reads against API/RLS negative tests; UI visibility alone is not authorization proof.

### P1 — completeness and polish
1. Resolve integration dependencies for production batches, packing, QC/lab/QA release, customs/permit authorities, quantity reconciliation, loading/survey/laytime and real external voyage/AIS data.
2. Finish consistent status badges, empty states, help text, table overflow, responsive filters, date/time formatting and bulk-action feedback in lower-priority workspaces.
3. Provide documented owner-approved retention/encryption behavior for local field drafts on shared devices.
4. Validate analytics/report exports for source cut-off, role scope and reproducible report generation.

## Safety and release boundary

- This is a source/contract audit and UI-only revision; no Production deploy, data migration or database mutation was performed as part of UX changes.
- The isolated Neon Auth UAT work is tracked separately and is not a UX release gate for this revision.
- A green CI run proves automated build/contracts covered by that workflow only; it does not replace visual, device, real-user, RLS or business acceptance.
- UX status remains **PARTIAL** until the P0 gates have explicit evidence and owner sign-off.


---

## UX-02 role × route matrix execution addendum — 17 December 2026

### Completed source-level work
- Published `docs/UX/UX-02_ROLE_ROUTE_MATRIX_SOURCE_2026-12-17.md`: 40 canonical roles × 31 authenticated RoleGuard routes, with 377 allowed role-route combinations under a synthetic active-Project fixture.
- Added `src/ux/phase-s-role-route-matrix.test.ts` and registered it in the root test command. The contract freezes the expected route surface for every canonical role and checks the inventory against the live App route declarations.
- People & Work is now a platform-only page key, so Project Admin can still access Project-scoped Access & Role without seeing the Platform Admin People & Work workspace.
- Buyer, Supplier, External Provider and Funder-only role assignments are prevented from entering internal Port Network/Maritime routes solely through generic `documents.view` or `shipment.view` permissions. Explicit operational partner roles remain eligible; multi-role access requires at least one active non-portal operational role.
- Regression tests cover Buyer identity-mapping flag, expired/revoked/wrong-Project Field and My Work access, permission-loading/error fail-closed states, Platform Admin vs Project Admin separation, and partner/internal route separation.

### Interpretation
This is static source-derived route visibility plus automated deterministic backtesting. It is not live 40-persona UAT, not a full action-level matrix, and not proof of API/RLS object scope. The matrix assumptions (selected Project, active membership, active role, canonical permission template, no Manual Trial) are documented in the matrix file.

### Current remaining UX-02 P0 gates
1. Real browser persona × route tests using live UAT identities and permission state changes.
2. Action-level coverage for create/update/assign/review/approve/reject/post/reverse/export/upload/delete.
3. API/RLS negative tests for cross-Project, cross-Buyer/Supplier, notification/task deep links and direct object IDs.
4. Human review of Project switching, missing scope, expired role, multi-role context, keyboard focus and screen-reader status.
5. Exact-head CI for the newly registered Phase S route matrix must finish green before calling the source revision validated.


---

## UX validation closure checkpoint — 18 December 2026

**Validated exact main commit:** `d9f4e3c0886a87e1351420f74009cba7e0d213a6`.

### Responsive defects closed
- Dashboard topbar horizontal overflow at 320 px was traced to the one-row header and the Project context selector. At `max-width:400px`, topbar now wraps into two controlled rows; breadcrumb text truncates safely and the selector has a bounded width. The Back/Home and mobile-menu controls retain 44 px targets.
- PM Work Queue reason inputs were only 39 px high at the 768 px tablet breakpoint. The PM task-card input and action controls now receive a 44 px minimum height through `max-width:820px`.
- Phase N contract coverage now includes small-phone wrapping, assistive-technology labels, navigation drawer behavior and tablet touch-target sizing.

### Exact-head automated evidence
| Gate | Result | Evidence |
|---|---|---|
| Unit Tests #5855 | PASS | 145 test files passed; sandbox full rerun: 1,271 assertions passed |
| Dependency Audit Evidence #4196 | PASS | Exact commit `d9f4e3c` |
| Backend TypeScript | PASS | `npx tsc -p api/tsconfig.json` |
| Frontend TypeScript | PASS | `npm run typecheck --prefix frontend` |
| Frontend production build | PASS | 1,891 modules transformed; Vite build completed |
| Loopback Manual Trial browser acceptance | PASS | Dashboard/admin/PM/partner/field and multi-role flows |
| Private storage round-trip | PASS | Provider PUT → HEAD → GET checksum; temporary test object cleaned |

GitHub Actions:
- Unit Tests #5855: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50168953345
- Dependency Audit Evidence #4196: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50168953319

The browser acceptance covered 42 role dashboard renders, isolated Buyer Trial tab, Buyer/Supplier/Funder portal scopes, synthetic Field Capture receipt, assigned Transporter departure, Driver arrival, independent Checker verification, Warehouse receipt quantity tolerance, shared multi-role training, QC-to-PM hand-off and final-logout reset. The responsive assertions ran Dashboard and PM Work Queue at 320/360/375/390/414/768 px plus desktop; the 44 px navigation controls and PM reason input checks passed.

### Current disposition
- UX-00 static role × route inventory: **COMPLETE** for the current canonical 40-role catalogue and 31 guarded route entries.
- UX-01 responsive shell and tested responsive navigation controls: **SOURCE + AUTOMATED ACCEPTANCE PASS** for the tested surfaces and widths.
- UX-02 static role/page visibility and Platform Admin vs Project Admin boundary: **COMPLETE** in source; dynamic route/action and API/RLS checks remain open.
- Admin/PM/People & Work/My Work truth-state fixes: **IMPLEMENTED + REGRESSION PASS**.
- Loopback Manual Trial critical journey slice: **PASS** with synthetic in-memory users/data. This is not real UAT identity evidence.
- Overall UX release readiness remains **PARTIAL / NOT RELEASE-READY**. The exact-head CI/browser pass does not close live role × route × action UAT, cross-Project/partner API/RLS negatives, human screen-reader/accessibility walkthrough, actual field-device offline/restart/weak-network testing, shared-device cache privacy/retention or missing operational integration sources.

### Scope boundary
No Vercel deployment or Production release was performed for this responsive revision. No Production or UAT database mutation/migration was performed by the UX code changes. The browser workflow used Manual Trial synthetic in-memory mode; it did not verify Neon Auth sessions or live Production data.


## Extended workspace responsive acceptance — 18 December 2026

**Validated source commit:** `c16caa5bdf0edb28287b3daf0f52daca8445a811`.

The loopback browser acceptance now measures more than the app shell and task queue:
- **Admin Control Center:** the mounted dashboard detail drawer and Admin panel are measured at 320, 360, 375, 390, 414 and 768 px; the panel remains inside the viewport and does not create horizontal page overflow.
- **People Directory / Person 360:** the loaded directory, people list and profile panel are measured at the same phone/tablet widths. The browser test waits for the authorized directory payload and visible layout before asserting geometry.
- **PM Project 360:** the PM Project Detail route is opened as the appointed PM. The Lifecycle & dependencies disclosure is explicitly expanded before stage-card dimensions are checked; the stage grid and detail page are measured at the same widths. This prevents hidden disclosure content from being misclassified as a broken zero-width card.
- Existing Dashboard, Admin Work Overview and PM Work Queue assertions remain, including 44 px touch targets and visible keyboard focus checks.

### Exact-head evidence
- Unit Tests #5863: **SUCCESS**, 145 test files passed, including the expanded loopback browser acceptance.
- Dependency Audit Evidence #4204: **SUCCESS**.
- Backend application build, backend API typecheck, frontend typecheck, frontend build and production Docker build: **PASS**.
- Manual Trial browser: **PASS** — the full synthetic user/role journey completed with all responsive layout assertions for Admin Control Center, People Directory/Person 360, PM Project 360, Dashboard and PM Work Queue.
- Private storage real-provider PUT → HEAD → GET checksum verification: **PASS**, temporary object cleaned.

GitHub Actions:
- Unit Tests #5863: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50171761892
- Dependency Audit Evidence #4204: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50171761678

### Disposition
This closes the **automated responsive layout slice** for the tested surfaces and six viewport widths. It does not establish a human accessibility sign-off, full screen-reader semantics, all modules at all widths, field-device/offline recovery, or real UAT identity/permission behavior. Overall UX remains **PARTIAL / NOT RELEASE-READY** pending the remaining P0 gates above. No Vercel deploy, Production/UAT database mutation or migration was performed for this UX test revision.


---

## Direct-route authorization UX acceptance — 18 December 2026

**Exact source commit:** `4fa8fbc2eb91c7222dee8b219fae85cbf4b149bc`.

The loopback Manual Trial browser suite now verifies direct URL entry, not only menu visibility:
- Project Admin direct navigation to `/people-work` must show the RouteGuard denial and must not render an internal page title. The same persona is then required to reach `/access` successfully, preserving Project-scoped Access & Role.
- Buyer, Supplier and Funder personas are each sent directly to `/port-network` and `/maritime-operations`; both routes must be denied. Their own partner portal is re-opened and must still render afterwards.
- This supplements the Phase S static 40-role × 31-route matrix with a browser journey over seeded synthetic personas. It is not a full live 40-persona × every route/action test and it is not proof of server/API/RLS authorization.

### Exact-head evidence
- Unit Tests #5868: **SUCCESS** — 145 test files passed; expanded loopback browser acceptance passed.
- Dependency Audit Evidence #4209: **SUCCESS**.
- Backend/frontend typecheck, backend application and Docker build, frontend build: **PASS**.
- Browser acceptance includes 42 role dashboard renders, Admin/PM lifecycle, Admin Control Center, People Directory/Person 360, PM Project 360, partner portals, Field Capture and operational hand-offs. Responsive geometry checks cover 320/360/375/390/414/768 px. Direct-route negative cases described above passed.
- Private storage provider PUT → HEAD → GET checksum round-trip passed, with temporary object cleaned.

Links:
- Unit Tests #5868: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50172902391
- Dependency Audit Evidence #4209: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50172902511

### UX-02 interpretation
Static role/page visibility and these selected synthetic direct-route negative cases pass. Remaining UX-02 P0 work is live identity/role state coverage for every route and consequential action, plus API/RLS object-scope negatives. Overall UX remains **PARTIAL / NOT RELEASE-READY** pending those gates, human accessibility sign-off and field-device acceptance.

No Production deployment, Neon Auth mutation, database migration or RLS policy change was performed for this UI test revision.


---

## Role lifecycle and assistive-technology follow-up — 18 December 2026

### Source corrections
- Port/Maritime legacy-permission fallback now distinguishes a genuinely legacy principal with no membership metadata from a known membership/assignment that exists but is inactive, revoked, expired, role-disabled or belongs to another Project. The latter cases fail closed.
- A known partner-only legacy principal (Buyer, Supplier, External Provider or Funder) cannot obtain internal Port/Maritime route visibility through generic document/shipment permissions alone when structured assignment metadata is absent.
- Field Capture and My Work visibility now requires a selected Project and a resolved, non-error Project permission state. Stale client permission arrays do not keep these routes visible during a permission lookup or source failure.
- Toast feedback is exposed as an accessible live announcement: success/info use polite status semantics; errors use assertive alert semantics. Decorative icons are hidden from assistive technology.

### Regression tests added
- Phase K role-access contracts cover expired, revoked, inactive, role-disabled, cross-Project membership, known partner-only legacy role and Field/My Work loading/error states.
- Phase N navigation contracts cover status and error toast announcement semantics.
- Existing Phase S static source matrix remains the canonical 40 role × 31 guarded-route baseline. The new lifecycle contracts supplement, rather than replace, that matrix and do not claim server/API/RLS authorization.

### Updated disposition
- Source-level role lifecycle UX: improved; exact-head validation PASS on dff6fabc69351a2aa7bb7da36d2cede08b3a38c7 (Unit Tests #5948, Dependency Audit #4289).
- Dynamic browser role-change coverage across all roles/routes/actions: still open.
- API/RLS cross-Project/cross-partner and consequential-action negative tests: still open.
- Human keyboard/screen-reader acceptance and mobile Field Capture device/offline acceptance: still open.
- Overall UX: **PARTIAL / NOT RELEASE-READY**.


### Exact-head validation — 18 December 2026
- Main code/test/browser acceptance commit: dff6fabc69351a2aa7bb7da36d2cede08b3a38c7.
- Unit Tests #5948: SUCCESS, 146 test files / 1,289 tests passed.
- Backend application build, backend API typecheck, production Docker build, frontend typecheck and frontend production build: PASS.
- Manual Trial loopback browser acceptance: PASS. The current script verifies 42 role dashboard renders and the synthetic operational journeys; the Project Admin test checks that /people-work is denied, Access & Role remains hidden without a selected Project, and becomes available only after selecting the authorized fixture Project.
- Private storage provider PUT → HEAD → GET SHA-256 round-trip: PASS, temporary object cleaned.
- Dependency Audit Evidence #4289: SUCCESS.
- Unit Tests #5948: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50264403505; Dependency Audit #4289: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50264403549; source commit: https://github.com/koenbroto25/PKE-Export-Platform/commit/dff6fabc69351a2aa7bb7da36d2cede08b3a38c7.

The above closes the exact-head source/contract/synthetic-browser validation slice. It does not close live API/RLS object-scope negatives, dynamic live role × route × action coverage, human keyboard/screen-reader acceptance, or Field Capture real-device/offline/privacy acceptance. Overall UX remains PARTIAL / NOT RELEASE-READY.


## Latest exact-head follow-up — Project selector reset and direct Access URL (18 December 2026)

The Project Admin browser acceptance was tightened again after the seeded persona setup was found to retain the DEMO Project. The test now explicitly clears the Project selector, accepts the context-switch confirmation, verifies Akses & Role stays hidden, and attempts the direct /access route before selecting the Project again. This preserves the rule that the route is Project-scoped; it does not widen access.

Exact source/test/browser commit 13f2945c283119fe93b239b3ee324cd8da87bc32 passed:
- Unit Tests #5959: 146 files / 1,290 tests; backend + frontend typecheck/build and Docker build PASS.
- Loopback Manual Trial browser acceptance PASS, including selected Project clearing, direct /access denial, restore after Project re-selection and existing role/partner/operational journeys.
- Private storage PUT → HEAD → GET SHA-256 round-trip PASS with cleanup.
- Dependency Audit Evidence #4300 PASS.

Evidence: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50266424459 and https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50266424485.

This is synthetic browser acceptance. Full live role × route × action, server/API/RLS object-scope negatives, human accessibility and real mobile/offline acceptance remain open. Overall UX remains PARTIAL / NOT RELEASE-READY.


## API/RLS negative acceptance follow-up — 18 December 2026

### New isolated real-API test scenario
`src/integration/acceptance-api-smoke.test.ts` now includes one focused scenario covering cross-Project work-item reads/events/mutations, an unassigned viewer's task visibility, and notification recipient isolation. It seeds synthetic data using the acceptance owner DB connection, accesses endpoints through the production API handler using signed test JWTs, and expects empty/404 outcomes for mismatched Project/object scope. This is not a Unit Test or browser-only assertion: it is part of the separate isolated database acceptance suite.

The paired `src/project-work-items.contract.test.ts` contract keeps this test linked to the regular unit suite and asserts that the runner is pinned to `pke_acceptance`, the approved host and owner/runtime roles, and is not allowed under Vercel.

### Exact-head regular CI
- Commit `10b9c4e40e34266d8aad9b7c585b455a5c849dc9`.
- Unit Tests #5967: SUCCESS — 146 files / 1,292 tests.
- Dependency Audit Evidence #4308: SUCCESS.
- Backend/frontend typecheck and build, Docker build, loopback Manual Trial browser acceptance, and private storage SHA-256 round-trip: PASS.
- Unit run: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50269021611
- Audit run: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50269021618

### Explicit remaining gate
The new database-backed cross-Project/recipient-isolation test is **implemented, not yet executed**. It requires the separate manual `PKE Isolated Database Acceptance` workflow (`confirm_acceptance_database=true`). That workflow verifies its target as `pke_acceptance` before using owner/runtime roles and does not run against Production. No dispatch capability was available in this session, so there is no live API/RLS PASS claim. Overall UX remains **PARTIAL / NOT RELEASE-READY**.


## Accessibility hardening — Project selector and reduced motion (18 December 2026)

### Source changes
- Restored a visible keyboard focus indicator for `.project-picker select`, which previously had `outline: 0` without a replacement focus-visible ring.
- The Project selector container now has a minimum 44px height, with focus-within border/shadow feedback.
- Added global `prefers-reduced-motion: reduce` treatment for scroll behavior, animations and transitions.
- Named icon-only actions for closing the Shipment Allocation form and refreshing Cash Advance / Cost Obligation records.
- Extended the loopback browser check to tab from the active navigation link through the workspace to Project selector, require `:focus-visible` and a nonzero outline, assert the 44px selector target, and emulate reduced motion while checking loader/control durations.

### Validation
Exact source/test/browser commit `ba37f27be9b0ade8918ae025c7af7012f098110a` passed:
- Unit Tests #5975: 146 files / 1,294 tests.
- Dependency Audit Evidence #4316: PASS.
- Backend/frontend typecheck and build, Docker build: PASS.
- Browser acceptance: PASS — 42 role dashboards, existing role/partner/operational journeys and the new keyboard focus / reduced-motion assertions.
- Private storage PUT → HEAD → GET SHA-256 round-trip: PASS, temporary object removed.

Evidence: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50271896246 and https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50271896205.

### Not closed by automation
No human screen-reader walkthrough, high-contrast/magnification review, full design-system contrast audit, every-form validation review or all-route manual keyboard acceptance has been signed off. Overall UX remains **PARTIAL / NOT RELEASE-READY**.


## Global native-select focus and logout accessible name — 18 December 2026

The follow-up pass applied the visible keyboard focus rule to all native `<select>` controls across the workspace and gave the workspace logout icon control an explicit accessible name (`Keluar dari akun`), rather than relying solely on a tooltip. Phase N source contracts cover these behaviors.

Exact commit `0fa0bb69021e2eee206dc752558c17d2d8cbc6b6` passed Unit Tests #5981 (146 files / 1,295 tests) and Dependency Audit Evidence #4322. Backend/frontend typecheck/build, Docker build, loopback Manual Trial browser acceptance (42 role dashboard renders, Project selector keyboard focus and reduced-motion checks) and private-storage PUT/HEAD/GET checksum round-trip passed.

Evidence: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50273119435 and https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50273119361.

Human screen-reader, contrast, magnification, all-route keyboard and form-state review remain open. This is automated evidence, not a WCAG conformance sign-off. Overall UX remains **PARTIAL / NOT RELEASE-READY**.
