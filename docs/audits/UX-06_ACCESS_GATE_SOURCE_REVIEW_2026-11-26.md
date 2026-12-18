# UX-06 Access Gate Source Review — 26 November 2026

Branch: `p20/platform-continuation-20261123`

Source blobs:
- `frontend/src/role-permissions.ts`: `ef554632d66387599c0aaeb6638b54aa126ffe10`
- `frontend/src/App.tsx`: `30f9398687033242778adaf50236dc8e3a380048`

## Confirmed source behavior

### RoleGuard
- No active identity: shows identity loading.
- Permission loading: displays a verifying-permission loading state.
- Project permission error with selected Project for non-Platform Admin: fail-closed error state.
- Route access: any allowed key passes if `hasPageAccess` returns true; otherwise denied state.
- This is a UI guard only; it must not replace API/RLS enforcement.

### Project scope and role expiry
- `hasProjectPermission` returns false when user absent, Project not selected, permission loading, or permission error.
- Active role assignments filter active state, inactive role, revoked timestamp, and expiration timestamp.
- `projects` page requires Platform Admin or active Project membership.
- `project-detail` requires `project.view`; edit/configuration/roles/members use distinct permissions.
- Finance and Reports have explicit role sets in addition to permission requirements.
- Field and My Work require selected Project and role/permission conditions.

### Special route gates
- `notifications` currently returns true from `hasPageAccess`; actual route still requires `activeUser` via RoleGuard. **Resource-level scoping, task/project disclosure and notification action authorization must be verified in API/RLS tests.** This is a P0 negative-test requirement, not proof of a vulnerability.
- `buyer` requires buyer portal feature enablement.
- `supplier` requires both supplier and shipment view permissions.
- `transporter` requires trip recording and checkpoint verification permissions.
- `funder` requires active funder role and funder permission.
- `maritime-operations` requires Project scope plus one of vessel/voyage/shipping permissions, except Platform Admin.
- `port-network` allows Platform Admin or selected port/master permissions.
- `p1-workflows` is an OR gate across multiple domain permissions; each individual action must still be permission-scoped and server validated.

## P0 regression matrix
1. Authenticated user with no Project selected: dashboard and routes requiring Project must not show stale prior-Project data.
2. Project permission load pending/error: no sensitive page or action should render/execute.
3. Direct URL bypass attempt for each route and action, including route keys with OR requirements.
4. Membership inactive; role inactive; role revoked; role expired; role active on a different Project.
5. Switch Project during fetch and verify old response cannot overwrite new scope.
6. Notification/task deep links: verify server-side actor, Project and object scope; cross-Project IDs must be rejected.
7. Partner portals: test buyer/supplier/transporter/warehouse/funder cross-tenant object IDs and action permission.
8. Platform Admin vs Project Admin boundary: Project Admin cannot elevate to platform-wide access.
9. Multi-role user: controls and data remain limited to permission intersection/explicitly granted permissions, not the union of role labels alone.
10. Maker-checker/approval routes: same actor cannot bypass segregation through alternate route or direct API.

## Implementation decision
Do not change permission behavior based on this static review alone. The next safe code task is test coverage and source-level API scope mapping, followed by minimal UX improvements with executable regression validation. This file does not claim runtime test results.

No code, Neon, Vercel deployment, main-branch, merge or rebase operations were performed.


---

## Current-source follow-up — Project role lifecycle and legacy permission fallback (18 December 2026)

The following source-level corrections supersede the older summary where it implied that role expiry/revocation had already been fully covered by the UI gates:

1. **Partner-only legacy identities:** the permission-only compatibility fallback for Port/Maritime is now denied when the known legacy principal role is Buyer, Supplier, External Provider or Funder, even when a Project has no structured role-assignment array.
2. **Known membership scope:** when membership records exist, a membership only on another Project cannot be treated as "no membership metadata" for the selected Project.
3. **Inactive assignment:** if assignment metadata exists on the selected Project, the UI now requires at least one current operational assignment. Inactive, disabled, revoked and expired assignments cannot fall through to the legacy permission-only allowance.
4. **Field Capture / My Work:** these menu/route gates now require a selected Project and resolved, non-error Project permission state before using role assignments. Previously cached permission arrays cannot keep these entries visible while the current permission lookup is loading or failed.
5. **Accessible action feedback:** app toasts expose role=status with polite live announcement for success/info and role=alert with assertive live announcement for errors. Decorative status icons are hidden from assistive technology.

### Added regression coverage

Phase K role-access contracts now explicitly exercise:
- expired operational assignment;
- revoked assignment;
- assignment-level inactive state;
- role-catalogue inactive state;
- membership only on a different Project;
- legacy permission-only fallback for principals with no membership metadata;
- legacy labels with case/space normalization for partner-only identities;
- Field/My Work while permission state is loading or failed;
- inactive selected Project membership.

Phase N navigation contracts verify accessible toast announcement semantics. These are deterministic source/unit contracts, not proof that server API/RLS authorization is correct. The API remains the security boundary.

### Remaining P0 work

- Execute the full 40 canonical roles × 31 guarded routes under live/seeded browser identities, including expired, revoked and multi-role states.
- Exercise consequential actions and API/RLS negative cases for cross-Project, cross-Buyer/Supplier, notification/task deep links and direct object IDs.
- Verify menu visibility and RouteGuard behavior after a role change during an open browser session, not only at initial login.
- Complete independent keyboard/screen-reader and field-device/offline acceptance.

The static visibility matrix and this focused role-lifecycle patch remain **PARTIAL** until these dynamic and server-side gates pass.


### Exact-head regression validation — 18 December 2026
The current-source role-lifecycle patch and its regression tests passed Unit Tests #5948 (146 files / 1,289 tests). Dependency Audit Evidence #4289 also passed. The browser acceptance script passed with explicit Project Admin scope checks: People & Work is denied, Access & Role is hidden until a Project is selected, then the project-scoped page is available. This is synthetic browser acceptance; API/RLS negative cases and live role-change tests remain open.


### Latest exact-head no-Project Access acceptance — 18 December 2026
Unit Tests #5959 passed (146 files / 1,290 tests) and Dependency Audit Evidence #4300 passed on commit 13f2945c283119fe93b239b3ee324cd8da87bc32. The browser script explicitly clears the seeded Project selector and accepts the context-switch confirmation before asserting both menu hiding and direct /access route denial. It then selects the authorized Project and confirms scoped Access works. Browser journey and private-storage PUT/HEAD/GET checksum round-trip passed. This remains synthetic UI evidence; live API/RLS object-scope negative tests and live role changes remain open.


### API/RLS negative acceptance added — 18 December 2026
A new isolated acceptance scenario was added to `src/integration/acceptance-api-smoke.test.ts` for (1) a work-item ID requested through a different Project URL, (2) cross-Project mutation, (3) work-item/event reads by a user with no active Project role, and (4) per-recipient notification inbox isolation. The paired source contract checks the test is present and that `scripts/test-db/run-acceptance.mjs` pins the host/database (`pke_acceptance`), roles (`app_runtime_secure` / `neondb_owner`) and rejects Vercel.

Exact regular CI on commit `10b9c4e40e34266d8aad9b7c585b455a5c849dc9`: Unit Tests #5967 PASS (146 files / 1,292 tests), Dependency Audit #4308 PASS, browser acceptance PASS, private-storage checksum round-trip PASS. The database-backed acceptance has **not yet been executed**; it requires the dedicated manual `PKE Isolated Database Acceptance` workflow with an explicit boolean confirmation. No Production mutation or RLS migration was performed. Until that separate workflow passes, API/RLS live negative acceptance remains OPEN.
