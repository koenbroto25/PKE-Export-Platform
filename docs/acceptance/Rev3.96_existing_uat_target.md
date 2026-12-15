# PKE Acceptance Evidence Addendum Rev3.96

Date: 15 December 2026

## Existing isolated target discovered

Read-only inventory found an existing non-default Neon branch and database; no branch or database was created.

- Project: `purple-base-63944903`
- Branch: `pke-persistent-auth-uat-20261208`
- Branch ID: `br-silent-shadow-b3oyv0t0`
- Parent: canonical Production branch `br-damp-shape-b3xlh4nr`
- Branch state: `ready`; non-default
- Database: `pke_acceptance`
- Endpoint: `ep-cold-term-b35ld1wx.c-4.ap-southeast-1.aws.neon.tech` (pooler endpoint used for connection strings)

## Isolation inventory

Read-only checks on `pke_acceptance`:

- 145 users; all 145 use synthetic `SD-` / `example.invalid` identities.
- 23 Projects; all 23 names are `SD-` prefixed.
- 22 Buyers; all 22 are `SD-` prefixed.
- 0 shipments, 0 cost obligations, 0 journal entries, 0 journal lines.
- 40 report runs; all non-null requester IDs resolve to existing users.
- 194 audit events; all non-null actor IDs resolve to existing users.
- 184 public base tables, 552 public policies, and 181 public functions.
- RLS is enabled for users, projects, shipments, cost obligations, journal entries, journal lines, report runs, and audit events. `audit_events` also has FORCE ROW LEVEL SECURITY.

Runtime role proof:

- `current_database() = pke_acceptance`
- `current_user = session_user = app_runtime_secure`
- `rolsuper=false`, `rolbypassrls=false`, `rolcreatedb=false`, `rolcreaterole=false`
- Resolver EXECUTE and role-allowlist SELECT are granted; role-allowlist INSERT/UPDATE/DELETE are denied.
- With no application identity context, runtime role sees zero rows in users, projects, shipments, cost obligations, journal entries, and report runs (default-deny smoke).

## Migration 143 function-level acceptance probe

The repository source file `migrations/143_pm_candidate_provisioning.sql` was SHA-256 checked against:

`87d10a5c9abf9d0685e4f873c2bc5a206b9567b327d92ce8e1ad285075031e70`

The PM candidate provisioning function was absent before the isolated check. Its DDL and grants from that checksum-verified source were applied only to the existing `pke_acceptance` database on the UAT branch (not Production `neondb`).

Postflight verified:

- SECURITY DEFINER enabled.
- Function owner is `neondb_owner`.
- Fixed `search_path=pg_catalog, public`.
- EXECUTE granted to `app_runtime_secure`; PUBLIC EXECUTE denied.
- Admin guard and `pending_auth` result state are present.

A call as `app_runtime_secure` without admin context failed closed with SQLSTATE `42501` (`platform admin required`).

A positive function-level PM candidate contract probe ran under an existing synthetic admin context inside a forced rollback subtransaction. It checked the returned pending PM state (role `pm`, inactive, no Neon Auth identity, `pending_auth`) and then deliberately rolled back. Post-rollback verification showed no probe user remained; approval-event count remained 22 and PM provisioning audit-event count remained 0. No fixture persisted.

**Important accounting:** the DDL statements were applied through the Neon transaction interface after verifying the complete source file hash. This was not a run of the repository's full checksum-pinned migration runner, and no migration-history row was written. Do not represent this as a canonical Production migration or as the full Migration 143 workflow PASS.

## Remaining full acceptance blocker

The existing `.github/workflows/pke-acceptance-database.yml` currently checks out `main` and the provisioning/acceptance scripts pin the Production endpoint host `ep-odd-resonance...`. The discovered isolated database is on the existing UAT branch endpoint `ep-cold-term...`.

Therefore the full real Express P1/P3/P6 acceptance workflow has not been run. It needs:
1. Runner/provisioning/migration scripts explicitly aligned to the exact existing UAT branch and `pke_acceptance` database.
2. Workflow checkout changed to the intended audited source branch.
3. The three GitHub Actions secrets `PKE_ACCEPTANCE_SOURCE_DATABASE_URL`, `PKE_ACCEPTANCE_OWNER_DATABASE_URL`, and `PKE_ACCEPTANCE_RUNTIME_DATABASE_URL` set to the matching UAT-branch endpoints and roles.

The connected GitHub tools in this session can inspect and modify repository files and PR comments but do not expose workflow-dispatch or Actions-secret update operations. No secrets were read or changed, and no workflow was dispatched to an incorrect target.

## Safety disposition

- No write was made to canonical Production `neondb`.
- No Neon branch/database was created.
- Only the isolated UAT branch's `pke_acceptance` database received the PM provisioning function DDL.
- No Vercel deployment or deployment setting was changed.
- PR #28 remains open and unmerged.
- P1/P3/P6 real API lifecycle acceptance remains pending; this addendum records database-level isolation, runtime-role, RLS-default-deny, and PM function rollback evidence only.
