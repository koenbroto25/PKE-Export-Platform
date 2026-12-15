# Rev3.98 — P1/P3/P6 HTTP route-boundary smoke added

Date: 2026-12-16  
Branch: `audit/marathon-p0-p8-20261215`  
Code commit: `97ac4d04cbbfff53c8de96b82b0f10f666533a33`

## Scope completed

Extended `src/test/acceptance-api-dependency-injection.smoke.test.ts` to exercise the actual Express HTTP application over loopback for these route boundaries:

- P1 Shipment: `POST /api/v1/projects/:projectId/shipments`
- P3 Finance: `GET /api/v1/cost-obligations` and `POST /api/v1/cost-obligations`
- P6 Report worker: `POST /api/v1/reports/runs/:runId/process`

For each route, the smoke test sends:
- an anonymous request, expected HTTP 401;
- a request with an invalid bearer token, expected HTTP 401.

The test also checks that the injected acceptance pool remains clean after these rejected requests. This exercises the live Express route registration and authentication middleware without reaching database mutation paths.

## Verification status

- Code committed to PR #28: `97ac4d04cbbfff53c8de96b82b0f10f666533a33`.
- CI for this exact commit: NOT YET OBSERVED. The latest Unit Tests run available during this check was run #5499 on the preceding commit `5a059e0ca897a4286b63c4cf6f0814b01a11bede`; its offline unit/security step had passed, while the overall job was still running browser acceptance and private-storage checks. It does not include this new test revision.
- The manual database-backed workflow `PKE Isolated Database Acceptance` has not been dispatched. No workflow-dispatch action is available in the connected GitHub tools.
- No live database-backed P1/P3/P6 happy-path, validation, RLS-authorized path, report artifact, or rollback lifecycle is claimed PASS by this addendum.

## Safety boundary

- No Neon database was queried or modified for this HTTP test addition.
- No synthetic fixture was inserted.
- No Production database, migration, Auth, storage, or Vercel configuration was changed.
- Existing persistent-fixture acceptance remains separate and must not be described as rollback-isolated.

## Required next verification

Run the root Unit Tests workflow on this commit and require the new HTTP smoke test to pass. Then run the manual isolated acceptance workflow only after the three existing UAT database Actions secrets and required storage secrets are confirmed in GitHub Actions. Keep it on the existing UAT `pke_acceptance` database; do not create another Neon branch/database or target Production.
