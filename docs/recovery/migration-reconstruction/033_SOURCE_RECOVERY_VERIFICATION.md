# Migration 029–035 raw-source recovery verification

Date: 15 December 2026

Raw SQL files for migrations 029–033 were recovered from the user's Library. SHA-256 was computed over the materialized raw file bytes and matched the corresponding applied checksums recorded in the authoritative migration history:

| ID | File | SHA-256 | Raw bytes | Result |
|---:|---|---|---:|---|
| 029 | `029_restrict_set_rls_context_public_execute.sql` | `d7b9376495a36e5bf5e90539403b674eb39f1df01308744a262eb6519f4ea5d1` | 434 | Exact match |
| 030 | `030_validate_production_foreign_keys.sql` | `2bb2f8fcc9f947669b1712214d425679e9b6385269d4e471f77f09a028b6b499` | 610 | Exact match |
| 031 | `031_harden_rls_context_function.sql` | `90a07b35c9b40758ad33c4e6c28407c341dcdd67310c8ead76fe5fe965bde788` | 918 | Exact match |
| 032 | `032_seed_core_currency_reference_data.sql` | `1944c163d1185e8bf606b411b305f36a0c732d76118934db0a9c57dbb5328f48` | 736 | Exact match |
| 033 | `033_candidate_tenant_scoped_relations_rls_gps_reports.sql` | `bc759884315ecf3b0716f04581b7677e3ca4ec1dec2c683fab777ca848523029` | 16010 | Exact match |

The 029–032 repository recovery copies are replaced with exact source text. Migration 033's exact raw file remains in the Library as the recovered original; its historical header comments are preserved and are not evidence that the applied history is false.

Migrations 034 and 035 remain unresolved: no raw file with the exact recorded checksum has been recovered. Do not reconstruct or replay any migration. Production already records 029–035 as applied.
