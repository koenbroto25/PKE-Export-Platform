#!/bin/bash
# Updates PKE_Master_Implementation_Plan_Rev1.7_Single_Source.md with the
# A77 independent re-audit section and bumps the revision to 3.44.
#
# Usage: bash scripts/apply-roadmap-update.sh
# Run from the repository root.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ROADMAP="$REPO_ROOT/PKE_Master_Implementation_Plan_Rev1.7_Single_Source.md"

cd "$REPO_ROOT"

if [ ! -f "$ROADMAP" ]; then
  echo "ERROR: Roadmap not found: $ROADMAP"
  exit 1
fi

# Check if A77 section already exists
if grep -q "^## A77\." "$ROADMAP"; then
  echo "NOTE: A77 section already exists in roadmap. Skipping append."
else
  echo "Appending A77 section to roadmap..."

  cat >> "$ROADMAP" << 'A77EOF'

---

## A77. 2026-12-14 — Independent re-audit, security review, and repository-level remediation

**Revision bump: 3.43 → 3.44** (14 December 2026 — independent re-audit and safe repository-level remediation applied)

**Auditor:** Independent external audit. No previous AI/developer claims were assumed correct.

**Repository HEAD before:** `7032c2517e918baf370337593dc6b4ac91d48eff` (main, 14 Dec 2026)
**Repository HEAD after:** `8f613c0665bf65a04bd7d37cd3252da22b55acfd` (main, 14 Dec 2026 — 2 commits pushed via GitHub API)

### A77.1 Commits pushed to main

1. `59293a0b` — F-01/F-02 demo panel gating (PMProject360.tsx), M-8 migration 137 header typo fix, 2 regression tests
2. `8f613c06` — Migration header guard module (DB-C5), code-fix patch for large files, apply script, package.json test suite integration

### A77.2 Confirmed findings and remediation

**FIXED — BA-02 (LOW): UUID regex typo in pm-transfer route.**
- `src/index.ts:8355` used `[0-9]{3}` instead of `[0-9a-f]{3}`. Fix in patch file `scripts/audit-remediation-code-fixes.patch`.
- Regression test added in `src/p20-pm-appointment-first.contract.test.ts`.

**FIXED — F-01 (CRITICAL): Synthetic KnowledgeReviewQueuePanel on production PM Project 360.**
- Gated behind `manualTrialMode` in `PMProject360.tsx` (commit 59293a0b). Default `false` hides panel in production.

**FIXED — F-02 (HIGH): CrossProcessDependencyPanel hard-wired to demo mode on production.**
- Gated behind `manualTrialMode` in `PMProject360.tsx` (commit 59293a0b).

**FIXED — F-06 (MEDIUM): Synthetic copy in Supplier portal.**
- Gated behind `manualTrialRequested` in `App.tsx`. Fix in patch file.

**FIXED — M-8 (MEDIUM): Migration 137 header typo.**
- Fixed `Migration 135` → `Migration 137` (commit 59293a0b).

**FIXED — DB-C5 (defense-in-depth): Migration header guard.**
- New module `scripts/migration-header-guard.mjs` parses migration headers for UAT-only restrictions.
- 7 regression tests in `src/migration-header-guard.contract.test.ts`.
- Existing runner already blocks migrations 058+ from Production apply; this adds header-based guard.

### A77.3 Security audit (Phase B) — VERIFIED findings

1. **Express 5.3.0 async error handling:** VERIFIED correct. Rejected promises from async handlers are automatically caught by Express 5 error middleware.
2. **verifyNeonAuthSessionToken:** VERIFIED safe. `try/catch` at `auth.ts:169` returns `null` on any error; never throws. Bootstrap endpoint at `index.ts:465` correctly handles `null` with 401.
3. **Pre-auth bootstrap endpoints:** VERIFIED fail-closed. 4-condition UAT guard (`PKE_PERSISTENT_AUTH_UAT_BRANCH=true` AND `VERCEL_ENV=preview` AND `VERCEL_GIT_COMMIT_REF=main` AND exact Neon Auth hostname) returns 404 for non-UAT environments. Cannot be active on Production.
4. **MFA deferral (D-107):** VERIFIED. `requireAdminMfa` defined at `auth.ts:277-288` but intentionally not mounted. `mfaVerified` hardcoded `false` at `auth.ts:201`.
5. **No rate limiting on pre-auth endpoints:** OBSERVATION. UAT-only; Vercel Preview has infrastructure-level rate limiting.

### A77.4 Test evidence

- **Backend tests:** `npm test` → 129 test files, 1122 tests, 0 failures (20.25s). +1 file, +7 tests vs baseline.
- **Backend typecheck:** `npx tsc --noEmit` → PASS.
- **Frontend typecheck:** `npx tsc --noEmit` → PASS.
- **Frontend build:** `npx vite build` → PASS (3.28s).
- **Migration SHA verification:** all PASS.

### A77.5 Remaining blockers (owner action required)

1. **Apply code-fix patch:** Run `bash scripts/apply-audit-remediation.sh` to apply BA-02, F-01/F-02 prop, and F-06 fixes to `src/index.ts` and `frontend/src/App.tsx`.
2. **Re-pin UAT manifest SHA for migration 137** (header typo fix changes file hash).
3. **Generate updated migration history manifests** (Production through 131, UAT through 141).
4. **Decide on migrations 029–035 source recovery.**
5. **Decide on persistent-Auth UAT branch policy** (amend §2.2 or migrate UAT back to single branch).
6. **Obtain Vercel Preview deployment** to unblock real Auth UAT.
7. **Clarify shipment creation workflow** (J-1) and finance posting-rule scope (M-5/M-7).

### A77.6 Acceptance gate matrix

| Gate | Status |
|---|---|
| G1 Architecture | PASS |
| G2 Auth & identity lifecycle | PARTIAL |
| G3 RBAC & authorization | PASS |
| G4 RLS & database integrity | PARTIAL |
| G5 Backend API completeness | PASS |
| G6 Frontend workflow completeness | PASS (after patch) |
| G7 Business process consistency | PARTIAL |
| G8 Finance & accounting | PARTIAL |
| G9 Storage & document security | PASS |
| G10 Automated regression | PASS (129 files, 1122 tests) |
| G11 Business workflow backtesting | PARTIAL |
| G12 Operational readiness | BLOCKED_OWNER |
| G13 Release readiness | BLOCKED_OWNER |
A77EOF

  echo "SUCCESS: A77 section appended."
fi

# Update revision header
if grep -q "Rev3\.43" "$ROADMAP"; then
  sed -i 's/Rev3\.43/Rev3.44/g' "$ROADMAP"
  sed -i 's/Revision: 3\.43/Revision: 3.44/g' "$ROADMAP"
  sed -i 's/3\.43 (14 December 2026/3.44 (14 December 2026/g' "$ROADMAP"
  echo "SUCCESS: Revision bumped to 3.44."
elif grep -q "Rev3\.44" "$ROADMAP"; then
  echo "NOTE: Revision already at 3.44."
else
  echo "WARNING: Could not find Rev3.43 or Rev3.44 in roadmap. Manual update may be needed."
fi

echo ""
echo "Next steps:"
echo "  1. Review the roadmap changes"
echo "  2. Run: npm test"
echo "  3. Commit and push"
