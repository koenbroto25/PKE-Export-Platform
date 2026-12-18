> **Historical snapshot notice (2 November 2026):** the 26-endpoint inventory and endpoint totals below describe the application at that date. They are not a current route count and must not be used as a present-day claim about which endpoints are unauthenticated. Current source evidence and the latest focused negative acceptance are documented in the 18 December 2026 update at the end of this file.

# PKE Export Platform v4.2.2 - API Authorization Matrix (Revision 02)

## Audit Date: 2026-11-02
## Method: Actual code inspection of src/index.ts

## Endpoint Inventory (26 total endpoints)

| Route ID | Method | Path | Authentication | Required Permission | Project Scope | Admin-only | RLS Dependency | Test Result |
|----------|--------|------|---------------|--------------------|-------------|------------|---------------|-------------|
| R1 | GET | /api/v1/health | None (public) | N/A | N/A | N/A | N/A | ⬜ Not tested |
| R2 | GET | /api/v1/me | x-user-id header | x-user-id | N/A | N/A | ⬜ Not verified |
| R3 | GET | /api/v1/roles | requireAdmin | requireAdmin | Admin | N/A | ⬜ Not tested |
| R4 | GET | /api/v1/contract-programs | None | N/A | N/A | N/A | ❌ Unauthenticated |
| R5 | GET | /api/v1/contract-programs/:id | None | N/A | N/A | N/A | ❌ Unauthenticated |
| R5a | POST | /api/v1/contract-programs | None | N/A | N/A | N/A | ❌ Unauthenticated |
| R6 | GET | /api/v1/cycle-policies | None | N/A | N/A | N/A | ❌ Unauthenticated |
| R7 | POST | /api/v1/cycle-policies | None | N/A | N/A | N/A | ❌ Unauthenticated |
| R8 | GET | /api/v1/projects | None | N/A | N/A | N/A | ❌ Unauthenticated |
| R9 | GET | /api/v1/projects/:id | None | N/A | N/A | N/A | ❌ Unauthenticated |
| R10 | POST | /api/v1/projects | None | N/A | N/A | N/A | ❌ Unauthenticated |
| R11 | POST | /api/v1/truck-trips | None | N/A | N/A | N/A | ❌ Unauthenticated |
| R11a | GET | /api/v1/truck-trips | None | N/A | N/A | N/A | ❌ Unauthenticated |
| R12 | POST | /api/v1/tracking-events | None | N/A | N/A | N/A | ❌ Unauthenticated |
| R13 | GET | /api/v1/tracking-events | None | N/A | N/A | N/A | ❌ Unauthenticated |
| R13a | GET | /api/v1/rab | None | N/A | N/A | N/A | ❌ Unauthenticated |
| R14 | POST | /api/v1/rab | None | N/A | N/A | N/A | ❌ Unauthenticated |
| R15 | GET | /api/v1/fx-rates | None | N/A | N/A | N/A | ❌ Unauthenticated |
| R16 | POST | /api/v1/fx-rates | None | N/A | N/A | N/A | ❌ Unauthenticated |
| R17 | GET | /api/v1/fx-exposure | None | N/A | N/A | N/A | ❌ Unauthenticated |
| R18 | POST | /api/v1/fx-exposure | None | N/A | N/A | N/A | ❌ Unauthenticated |
| R19 | GET | /api/v1/documents | requireAuth + requireAdmin | requireAuth + requireAdmin | N/A | ✅ Yes | ⬜ Not tested |
| R20 | POST | /api/v1/documents | requireAuth + requireAdmin | requireAuth + requireAdmin | N/A | ✅ Yes | ⬜ Not tested |
| R21 | POST | /api/v1/compliance-check | requireAuth + requireAdmin | requireAuth + requireAdmin | N/A | ✅ Yes | ⬜ Not tested |
| R22 | GET | /api/v1/country-packs | requireAuth + requireAdmin | requireAuth + requireAdmin | N/A | ✅ Yes | ⬜ Not tested |
| R23 | GET | /api/v1/regulatory-knowledge | requireAuth + requireAdmin | requireAuth + requireAdmin | N/A | ✅ Yes | ⬜ Not tested |

## Summary Counts

| Category | Count | Percentage |
|----------|-------|------------|
| Total endpoints | 26 | 100% |
| Unauthenticated private endpoints | 16 | 61.5% |
| Authenticated (requireAuth) | 5 | 19.2% |
| Admin-only (requireAuth + requireAdmin) | 5 | 19.2% |
| Public (health only) | 1 | 3.8% |

**Critical**: 16 of 26 endpoints (61.5%) have **no authentication middleware whatsoever**.

**No private business endpoint may remain publicly accessible.**

## Current source update — 18 December 2026

The 2 November route inventory above is historical. Current source has a global authenticated request boundary for `/api/v1` routes and a request-scoped transaction that sets the authenticated PKE user and role before database handlers run. Route-level RLS remains the final data boundary; hiding a page or checking a URL parameter is not sufficient on its own.

### Task and notification read boundaries inspected
- `GET /api/v1/projects/:projectId/work-items` binds the list query to the supplied Project ID and returns only rows permitted by PM-wide task-view permission or the active assigned-role path; Migration 049 enables and forces RLS on work items.
- `GET /api/v1/projects/:projectId/work-items/:id/events` binds both `project_id` and `work_item_id`. Its event SELECT policy checks that the event's parent work item has the same pair of identifiers; parent work-item RLS is applied to that existence check.
- `PATCH /api/v1/projects/:projectId/work-items/:id` first selects by both item ID and Project ID, then checks role/action permissions and assignment before mutation.
- `GET /api/v1/notifications` filters by the authenticated recipient ID. Migration 022's recipient SELECT policy independently checks `recipient_user_id = pke_current_user_id()`.
- Buyer master visibility is scoped to the selected Project or Platform Admin by Migration 121; Buyer self-read is based on the verified active mapping and separate recursion-safe policies in migrations 108/109.

### Newly added acceptance evidence
`src/integration/acceptance-api-smoke.test.ts` now contains an isolated real-API scenario for cross-Project list/event/mutation negatives, unassigned viewer task/event reads, and PM-vs-viewer notification recipient isolation. It is seeded with synthetic test identities and runs against the separate `pke_acceptance` database only. `src/project-work-items.contract.test.ts` adds two regular unit contracts proving the scenario is present and the acceptance runner is pinned to the approved host/database/roles and blocked in Vercel.

Regular exact-head CI on `10b9c4e40e34266d8aad9b7c585b455a5c849dc9`: Unit Tests #5967 PASS (146 files / 1,292 tests), Dependency Audit #4308 PASS, backend/frontend typecheck/build PASS, Docker build PASS, loopback browser acceptance PASS and private storage PUT/HEAD/GET checksum PASS. Links: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50269021611 and https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/50269021618.

**Important limitation:** the database-backed scenario is implemented but has not been run. The dedicated `PKE Isolated Database Acceptance` workflow requires an explicit manual `confirm_acceptance_database=true` input and checks `pke_acceptance`, `app_runtime_secure` and `neondb_owner` before running. No workflow dispatch capability was available in this session. Do not interpret regular Unit Tests as live API/RLS acceptance. Cross-Project and recipient isolation remain **PENDING LIVE ISOLATED ACCEPTANCE** until that workflow passes.
