# Migration 033 — exact source recovered; execution/replay remains prohibited

**Historical Production filename:** `033_candidate_tenant_scoped_relations_rls_gps_reports.sql`

**Historical Production SHA-256:** `bc759884315ecf3b0716f04581b7677e3ca4ec1dec2c683fab777ca848523029`

## Source authenticity closure — 15 December 2026

The original raw SQL file was recovered from the user's Library and its SHA-256 was calculated from the materialized raw bytes. The result exactly matches the authoritative checksum recorded for applied Migration 033 in `public.migration_history`.

This closes the source-authenticity gap for Migration 033. The original file is retained as recovered evidence in the Library; its exact SHA-256 is recorded in `migration_029_035_recovery_manifest.json`.

**Important historical-header discrepancy:** the recovered SQL itself contains comments saying “FINAL CANDIDATE FOR OWNER APPROVAL” and “REVIEW ONLY — NOT APPLIED”, and references the historical source project/branch. Those comments are part of the exact original bytes. They do not override the checksum-matched Production migration-history record showing Migration 033 as applied on 12 November 2026.

## Existing catalog context

The earlier parent/child comparison remains useful as cumulative context:
- Parent branch `br-gentle-thunder-b3z7y3bk`: 80 public tables, all RLS enabled, 0 FORCE RLS.
- Child branch `br-calm-glade-b3nrleet`: 152 public tables, all RLS enabled, 71 FORCE RLS.
- The comparison covers the full parent-to-child interval and must not be used as a substitute for the recovered exact SQL bytes.

## Execution boundary

- Migration 033 is already recorded as applied in Production.
- Do not replay it against Production or any existing database.
- Do not copy it into the executable `migrations/` directory or run it as a new migration.
- Any future schema change must be a separately numbered, forward-only reconciliation with its own reviewed checksum and owner approval.

## Remaining historical-source gaps

Migration 034 and Migration 035 still lack exact raw SQL source recovery. Their recorded filenames/checksums and review-only candidates are not substitutes for authentic bytes. Keep them blocked until raw files matching the manifest checksums are recovered.
