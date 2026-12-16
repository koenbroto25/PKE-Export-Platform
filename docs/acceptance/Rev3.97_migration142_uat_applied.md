# PKE Acceptance Evidence Addendum Rev3.97

Date: 16 Dec 2026

## Scope and target

Migration 142 was explicitly approved by the owner for the already-existing isolated UAT database, not Production.

- Neon project: `purple-base-63944903`
- Existing branch: `pke-persistent-auth-uat-20261208` (`br-silent-shadow-b3oyv0t0`)
- Database: `pke_acceptance`
- Migration execution role: `neondb_owner`
- Runtime role under verification: `app_runtime_secure`

No new branch/database was created. No Production database, Vercel setting, or deployment was changed.

## Migration 142 application

Source: `docs/recovery/release-proposals/142_accounting_checker_and_report_worker_rls.sql`

The exact proposal DDL was applied to the isolated UAT target after owner approval. The DDL was executed as four statements within one database transaction, omitting only the source file's outer BEGIN/COMMIT wrapper. No unrelated statements were added.

Preflight:
- `current_database() = pke_acceptance`
- `current_user = neondb_owner`
- `report_runs` RLS enabled
- `app_runtime_secure` has UPDATE table privilege
- No existing Accounting Checker mapping or allowlist entries
- No existing `pke_report_runs_process_own` policy
- Accountant role did not have `accounting.post` in its default allowlist

Postflight:
- `permissions.accounting.post` active
- `pke_project_role_policy` maps `accounting_checker` to `accounting_checker`, template version 1
- Checker allowlist contains exactly `project.view`, `accounting.view`, `accounting.post`
- Normal `accounting` role still has no default `accounting.post`
- `pke_report_runs_process_own` exists as UPDATE policy for `app_runtime_secure`
- Policy USING and WITH CHECK both require non-null project, requester equals `pke_current_user_id()`, and `pke_has_project_permission(project_id,'reports.create')`
- Runtime role is neither superuser nor BYPASSRLS

## Runtime RLS smoke

Connected directly as `app_runtime_secure`, set a non-existent synthetic current-user UUID in the transaction-local application context, and queried `report_runs`:
- Visible report rows: 0
- UPDATE matching project report rows: 0
- No row was modified.

A first attempt to `SET ROLE app_runtime_secure` from `neondb_owner` was rejected by PostgreSQL (role membership is not granted). The check was rerun by connecting directly as `app_runtime_secure` and passed. This is an expected least-privilege boundary, not a product test failure.

## CI evidence

On PR #28 head `14a17955a2ce97788d064c02217dcbf20cd0fc7b`:
- Unit Tests #5498 (run `49652828201`): SUCCESS.
- Dependency Audit Evidence #3840 (run `49652828138`): SUCCESS.

These workflows do not constitute the database-backed HTTP handler lifecycle acceptance.

## Remaining acceptance gaps

- The real Express HTTP acceptance workflow is manual-dispatch and was not launched by the connected GitHub Actions interface.
- The three GitHub Actions database secrets must be configured to the same existing UAT branch.
- Existing `src/integration/acceptance-api-smoke.test.ts` deliberately retains synthetic SD fixtures and append-only audit history; it is not rollback-isolated. Do not claim rollback acceptance from that suite.
- Full P1 Shipment, P3 Finance, and P6 Report HTTP lifecycle coverage (authenticated success/denial, state transitions, RLS, rollback, fixture cleanup, and external side-effect suppression) remains NOT RUN / NOT PASS.
- Migration history table remains empty; the DDL application was recorded in this evidence addendum rather than by writing an invented migration-history row.

## Disposition

Migration 142 is applied and postflight-verified on the approved isolated UAT database only. PKE Production remains unchanged. PR #28 remains open and unmerged. Release/HTTP acceptance remains gated on the runner secrets and a rollback-safe HTTP harness.
