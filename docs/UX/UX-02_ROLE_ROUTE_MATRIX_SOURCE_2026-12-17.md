# UX-02 Role × Route Matrix — Current Source, 17 December 2026

**Repository:** koenbroto25/PKE-Export-Platform  
**Matrix commit baseline:** current main at generation time  
**Source blobs:**
- `frontend/src/role-permissions.ts`: `8c164930b8ec7412c55475690c4203e8f6b0eee6`
- `src/role-catalogue.ts`: `74a8a8e66932ac7d866c4a2ca8762c6c702c93a2`
- `frontend/src/App.tsx`: `97f5391f64f76bda983690c68d2b5be0402f23e9`

## Purpose and limits

This is a deterministic **static route-visibility matrix** derived from the canonical role catalogue, the current `hasPageAccess` / `visiblePageKeys` rules and the active React Router guard declarations. It is not proof of server/API/RLS authorization, and it does not cover individual buttons or mutation actions. The matrix is now executable in `src/ux/phase-s-role-route-matrix.test.ts`.

The fixture assumes one active Project membership and role assignment for Project roles, the permission list in the canonical role template, no expired/revoked assignment, no permission-loading error, no Manual Trial mode, and a selected Project context named `UX-MATRIX-PROJECT`. Platform Admin is modelled as a platform principal without Project membership or selected Project. The Buyer portal is disabled in the baseline matrix because the app requires `buyerPortalEnabled=true` after identity mapping.

## Route guard inventory

31 authenticated application routes are protected by `RoleGuard`. `/projects/create` is a redirect to `/projects`, not a separate route/component access gate.

| Route | Guard key |
|---|---|
| `/` | `dashboard` |
| `/projects` | `projects` |
| `/pks-sites` | `pks-sites` |
| `/port-network` | `port-network` |
| `/maritime-operations` | `maritime-operations` |
| `/projects/:id` | `project-detail` |
| `/projects/:id/edit` | `project-edit` |
| `/projects/:id/configuration` | `project-configuration` |
| `/projects/:id/roles` | `project-roles` |
| `/projects/:id/members` | `project-members` |
| `/contracts` | `contracts` |
| `/operations` | `operations` |
| `/p1-workflows` | `p1-workflows` |
| `/my-work` | `my-work` |
| `/training` | `training` |
| `/field` | `field` |
| `/finance` | `finance` |
| `/compliance` | `compliance` |
| `/journal-entries` | `journal-entries` |
| `/reports` | `reports` |
| `/notifications` | `notifications` |
| `/people-work` | `people-work` |
| `/access` | `access` |
| `/shipment-allocations` | `shipment-allocations` |
| `/cash-advances` | `cash-advances` |
| `/payment-instructions` | `payment-instructions` |
| `/buyer` | `buyer` |
| `/supplier` | `supplier` |
| `/transporter` | `transporter` |
| `/warehouse` | `warehouse_manager` |
| `/funder` | `funder` |

## Canonical role visibility

Each route column is shown as a comma-separated allow-list. Every other guarded route in the preceding table is hidden/denied by the UI for that role under the stated fixture assumptions.

| Role code | Canonical role | Domain | Scope | Permission codes | Allowed direct routes |
|---|---|---|---|---:|---|
| `platform_admin` | Platform Administrator | governance | platform | 0 | `/, /projects, /pks-sites, /port-network, /maritime-operations, /projects/:id, /projects/:id/edit, /projects/:id/configuration, /projects/:id/roles, /projects/:id/members, /contracts, /operations, /p1-workflows, /my-work, /field, /finance, /compliance, /journal-entries, /reports, /notifications, /people-work, /access, /shipment-allocations, /cash-advances, /payment-instructions` |
| `project_admin` | Project Administrator | governance | project | 19 | `/, /projects, /port-network, /projects/:id, /projects/:id/edit, /projects/:id/configuration, /projects/:id/roles, /projects/:id/members, /p1-workflows, /my-work, /finance, /compliance, /journal-entries, /reports, /notifications, /access, /cash-advances` |
| `pm` | Project Manager | governance | project | 58 | `/, /projects, /pks-sites, /port-network, /maritime-operations, /projects/:id, /projects/:id/edit, /projects/:id/configuration, /projects/:id/roles, /projects/:id/members, /contracts, /operations, /p1-workflows, /my-work, /finance, /compliance, /reports, /notifications, /access, /shipment-allocations, /cash-advances, /supplier, /transporter, /warehouse` |
| `internal_auditor` | Internal Auditor | governance | project | 17 | `/, /projects, /port-network, /maritime-operations, /projects/:id, /operations, /p1-workflows, /my-work, /finance, /compliance, /journal-entries, /reports, /notifications, /shipment-allocations, /cash-advances, /transporter, /warehouse` |
| `procurement` | Procurement Officer | procurement | project | 19 | `/, /projects, /contracts, /p1-workflows, /my-work, /notifications` |
| `pks_site_manager` | PKS Site Manager | procurement | project | 7 | `/, /projects, /my-work, /field, /notifications` |
| `supplier` | Supplier | procurement | project | 7 | `/, /projects, /p1-workflows, /my-work, /notifications, /supplier` |
| `buyer` | Buyer | procurement | project | 4 | `/, /projects, /my-work, /notifications` |
| `contract_manager` | Contract Manager | procurement | project | 14 | `/, /projects, /contracts, /p1-workflows, /my-work, /notifications` |
| `production_manager` | Production Manager | production_quality | project | 10 | `/, /projects, /operations, /p1-workflows, /my-work, /field, /notifications, /warehouse` |
| `packing_supervisor` | Packing Supervisor | production_quality | project | 9 | `/, /projects, /operations, /p1-workflows, /my-work, /field, /notifications, /warehouse` |
| `qc_officer` | Quality Control Officer | production_quality | project | 9 | `/, /projects, /operations, /p1-workflows, /my-work, /field, /notifications, /warehouse` |
| `qa_manager` | Quality Assurance Manager | production_quality | project | 10 | `/, /projects, /port-network, /operations, /p1-workflows, /my-work, /field, /compliance, /notifications, /warehouse` |
| `laboratory_officer` | Laboratory Officer | production_quality | project | 7 | `/, /projects, /port-network, /operations, /p1-workflows, /my-work, /field, /notifications` |
| `hse_officer` | HSE Officer | production_quality | project | 12 | `/, /projects, /port-network, /operations, /p1-workflows, /my-work, /field, /compliance, /notifications` |
| `warehouse_manager` | Warehouse Manager | warehouse_logistics | project | 11 | `/, /projects, /port-network, /operations, /p1-workflows, /my-work, /field, /notifications, /transporter, /warehouse` |
| `warehouse_officer` | Warehouse Officer | warehouse_logistics | project | 5 | `/, /projects, /port-network, /operations, /p1-workflows, /my-work, /field, /notifications, /transporter, /warehouse` |
| `inventory_controller` | Inventory Controller | warehouse_logistics | project | 9 | `/, /projects, /port-network, /operations, /p1-workflows, /my-work, /notifications, /transporter, /warehouse` |
| `transport_manager` | Transport Manager | warehouse_logistics | project | 12 | `/, /projects, /maritime-operations, /operations, /p1-workflows, /my-work, /field, /notifications, /shipment-allocations, /transporter` |
| `dispatcher` | Dispatcher | warehouse_logistics | project | 10 | `/, /projects, /operations, /p1-workflows, /my-work, /field, /notifications, /transporter` |
| `transporter` | Transporter | warehouse_logistics | project | 6 | `/, /projects, /p1-workflows, /my-work, /field, /notifications, /transporter` |
| `checker` | Checker | warehouse_logistics | project | 6 | `/, /projects, /operations, /p1-workflows, /my-work, /field, /notifications, /transporter` |
| `driver` | Driver | warehouse_logistics | project | 5 | `/, /projects, /p1-workflows, /my-work, /field, /notifications, /transporter` |
| `master_of_loading` | Master of Loading | shipping_loading | project | 18 | `/, /projects, /port-network, /maritime-operations, /operations, /p1-workflows, /my-work, /field, /compliance, /notifications, /shipment-allocations, /warehouse` |
| `loading_supervisor` | Loading Supervisor | shipping_loading | project | 9 | `/, /projects, /maritime-operations, /operations, /p1-workflows, /my-work, /field, /notifications, /shipment-allocations` |
| `loading_operator` | Loading Operator | shipping_loading | project | 6 | `/, /projects, /maritime-operations, /operations, /p1-workflows, /my-work, /field, /notifications, /shipment-allocations` |
| `terminal_representative` | Terminal Representative | shipping_loading | project | 9 | `/, /projects, /port-network, /maritime-operations, /operations, /p1-workflows, /my-work, /field, /notifications, /shipment-allocations` |
| `shipping_agent` | Shipping Agent | shipping_loading | project | 16 | `/, /projects, /port-network, /maritime-operations, /operations, /p1-workflows, /my-work, /field, /notifications, /shipment-allocations` |
| `marine_surveyor` | Marine Surveyor | shipping_loading | project | 7 | `/, /projects, /port-network, /maritime-operations, /operations, /p1-workflows, /my-work, /field, /notifications, /shipment-allocations` |
| `ship_master` | Ship Master | shipping_loading | project | 7 | `/, /projects, /port-network, /maritime-operations, /p1-workflows, /my-work, /notifications` |
| `finance` | Finance Officer | finance | project | 11 | `/, /projects, /projects/:id, /my-work, /finance, /reports, /notifications, /cash-advances` |
| `accounting` | Accountant | finance | project | 7 | `/, /projects, /projects/:id, /my-work, /journal-entries, /reports, /notifications` |
| `accounting_checker` | Accounting Checker | finance | project | 3 | `/, /projects, /projects/:id, /my-work, /journal-entries, /notifications` |
| `cashier` | Cashier | finance | project | 3 | `/, /projects, /my-work, /finance, /reports, /notifications, /cash-advances, /payment-instructions` |
| `funder` | Project Funder | finance | project | 2 | `/, /projects, /projects/:id, /notifications, /funder` |
| `document_officer` | Document Officer | governance | project | 9 | `/, /projects, /port-network, /projects/:id, /my-work, /compliance, /notifications` |
| `external_provider` | External Provider | procurement | project | 7 | `/, /projects, /projects/:id, /my-work, /compliance, /notifications` |
| `field_manager` | Field Manager | warehouse_logistics | project | 9 | `/, /projects, /projects/:id, /operations, /p1-workflows, /my-work, /field, /notifications, /transporter` |
| `regulatory_compliance_officer` | Regulatory & Compliance Officer | governance | project | 15 | `/, /projects, /port-network, /maritime-operations, /projects/:id, /operations, /p1-workflows, /my-work, /compliance, /notifications, /shipment-allocations, /warehouse` |
| `viewer` | Viewer | governance | project | 7 | `/, /projects, /port-network, /maritime-operations, /projects/:id, /operations, /p1-workflows, /my-work, /reports, /notifications, /shipment-allocations, /warehouse` |

## Specific boundaries verified

1. **Platform Admin vs Project Admin:** `people-work` is now a dedicated platform-only page key. Project Admin may access Project-scoped `access` but does not see People & Work. This prevents a menu-to-component access-denied dead end.
2. **Partner portal vs internal Port/Maritime:** Buyer, Supplier, External Provider and Funder-only assignments do not gain internal Port Network/Maritime route visibility from generic `documents.view` or `shipment.view` permissions alone. Explicitly assigned operational roles such as Shipping Agent and Terminal Representative retain the routes required by their scoped duties. Multi-role users retain a route when at least one non-portal operational role is active.
3. **Buyer identity:** canonical Buyer permission codes alone do not expose `/buyer`; the page requires a verified `buyerPortalEnabled` flag. The isolated Manual Trial persona has its own exception, separately covered by existing tests.
4. **Field/My Work:** both require a selected Project, nonempty permission payload, and active selected-Project role assignment; revoked/expired/wrong-Project roles are tested fail-closed.
5. **Permission retrieval:** while the Project permission call is loading or errored, Project-scoped route access fails closed.

## Remaining UX-02 P0 acceptance gates

- Exercise every role × route on a real browser session, including loading/error/no-Project, revoked/expired role, selected-Project switch and multi-role overlap.
- Test each consequential action (create, update, assign, review, approve, reject, post, reverse, export, upload, delete) against the page's actual permission checks and API endpoint, not just the route guard.
- Execute API/RLS negative tests for cross-Project, cross-Buyer, cross-Supplier, direct object-ID and notification/task deep-link access.
- Validate that actual API responses and component-level controls conform to the matrix; UI route visibility is never treated as the security boundary.
- Complete manual keyboard/screen-reader and responsive browser/device acceptance for the same role personas.

## Current disposition

**Static source matrix: COMPLETE for the current canonical 40-role catalogue × 31 guarded route entries.**  
**Dynamic browser role × route × action acceptance: PARTIAL / NOT COMPLETE.**  
**API/RLS authorization evidence: tracked separately; this document makes no new claim of server-side access verification.**

Generated route-visibility total across role fixtures: 377 role-route allow combinations. This total is a static fixture count, not a live user population or permission grant total.


## 7. Selected direct-route browser checks — 18 December 2026

The active loopback Manual Trial acceptance script now verifies selected guarded routes by direct URL:
- Project Admin cannot enter Platform Admin-only People & Work at `/people-work`, but remains able to use Project-scoped `/access`.
- Buyer, Supplier and Funder cannot enter internal `/port-network` or `/maritime-operations` routes through generic portal permissions; their own partner portal remains accessible.

Exact source commit `4fa8fbc2eb91c7222dee8b219fae85cbf4b149bc` passed Unit Tests #5868 (145 test files) and Dependency Audit #4209. See:
- https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50172902391
- https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50172902511

These are selected synthetic browser checks, not full live role × route × action UAT and not API/RLS object authorization evidence. Complete the remaining negative tests for wrong Project, cross-Buyer/Supplier, direct object IDs, task/notification deep links and consequential write actions before UX-02 can be promoted beyond PARTIAL.


## 8. Role-state hardening follow-up — 18 December 2026

The 40 × 31 static baseline assumes all assignments are active. Focused role-lifecycle contracts now also cover states outside that baseline:

- Expired, revoked, inactive and role-disabled assignment metadata cannot preserve internal Port or Maritime route visibility through the legacy capability fallback.
- A membership recorded only on a different Project cannot be used to infer operational access for the selected Project.
- The permission-only legacy compatibility allowance remains available only when there is no membership metadata and the legacy principal is not a known partner-only identity. Buyer, Supplier, External Provider and Funder labels are normalized before the deny check.
- Field Capture and My Work are hidden while the selected Project permission fetch is loading or failed, even if a previous permission array is still present in the client model.
- The tests also preserve intentional compatibility for a legacy principal with explicit Project capability grants but no membership/assignment metadata.

Executable regression coverage: src/ux/phase-k-role-access-matrix.test.ts. The changes are UI/route-visibility safeguards; they do not alter backend permission policies and do not establish API/RLS authorization.

### Current disposition

Static canonical route matrix remains COMPLETE for the 40 × 31 baseline. Focused lifecycle state coverage is now added at source/unit level. Dynamic browser role changes, all-route expiry/revocation, action-level permission matrices, API/RLS negative tests and human accessibility/device acceptance remain PARTIAL / OPEN.


## 9. Exact-head regression evidence — 18 December 2026

The role lifecycle follow-up in Section 8 is included in exact-head CI on source/test/browser acceptance commit dff6fabc69351a2aa7bb7da36d2cede08b3a38c7:
- Unit Tests #5948: PASS — 146 files / 1,289 tests.
- Dependency Audit Evidence #4289: PASS.
- Browser acceptance verifies selected Project Admin direct-route behavior and that Project-scoped Access & Role remains hidden until a Project is selected.
- The new role lifecycle cases pass for expired/revoked/inactive/role-disabled assignments, wrong-Project membership, known partner-only legacy identities and permission-loading/error states.

This remains UI-route visibility and synthetic test evidence. The document's stated dynamic API/RLS, action-level, live role-change and human accessibility acceptance gates remain PARTIAL / OPEN.


## 10. Exact-head no-Project direct-route evidence — 18 December 2026

The acceptance script now clears the inherited DEMO Project context before asserting that a Project Admin cannot use either the Akses & Role menu item or the direct /access route. It accepts the app's explicit Project-switch confirmation, tests the empty context, then reselects the authorized Project and verifies normal scoped Access is restored.

Exact-head commit 13f2945c283119fe93b239b3ee324cd8da87bc32 passed Unit Tests #5959 (146 files / 1,290 tests), Dependency Audit Evidence #4300, frontend/backend typecheck/build, Docker build, loopback Manual Trial browser acceptance and private storage PUT/HEAD/GET SHA-256 verification. Links: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50266424459 and https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50266424485.

This closes the explicit no-Project route behavior for the synthetic Project Admin browser persona. Dynamic live all-role/action acceptance, API/RLS object-scope negatives and human accessibility remain PARTIAL / OPEN.


## 11. Keyboard and reduced-motion regression evidence — 18 December 2026

The Project scope selector previously removed its native outline but had no `:focus-visible` replacement. The current source adds a visible 3px selector focus ring, focus-within container cue and 44px minimum selector target. Global `prefers-reduced-motion: reduce` now suppresses long-running animations and transitions and disables smooth scroll behavior. Icon-only close/refresh actions in App.tsx now have accessible names.

The synthetic browser acceptance script traverses by keyboard from the active navigation link until the Project selector, checks the focus-visible ring and target height, and emulates the reduced-motion preference to inspect loader/control animation durations. Phase N source contracts pin these behaviors.

Exact source/test/browser commit `ba37f27be9b0ade8918ae025c7af7012f098110a` passed Unit Tests #5975 (146 files / 1,294 tests), Dependency Audit Evidence #4316, backend/frontend build and typecheck, Docker build, browser acceptance (42 role dashboard renders) and private-storage checksum round-trip. Evidence: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50271896246 and https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50271896205.

This remains automated synthetic acceptance and does not replace human WCAG review, screen-reader/magnification/high-contrast checks, all-route keyboard tests or full color-contrast verification. These remain PARTIAL / OPEN.


## 12. Global select focus and logout name — 18 December 2026

A final consistency pass added `select:focus-visible` across all native select controls and an explicit accessible name for the workspace logout icon control. Phase N contracts verify the CSS rule and semantic name. The existing real keyboard acceptance still traverses to the Project selector and checks its visible focus ring, minimum target size and reduced-motion response.

Exact commit `0fa0bb69021e2eee206dc752558c17d2d8cbc6b6` passed Unit Tests #5981 (146 files / 1,295 tests), Dependency Audit Evidence #4322, backend/frontend builds and typechecks, Docker build, browser acceptance (42 role dashboards) and private storage checksum round-trip. Evidence: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50273119435 and https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50273119361.

Human screen-reader, high-contrast/magnification, complete color-contrast and all-route keyboard review remain PARTIAL / OPEN.
