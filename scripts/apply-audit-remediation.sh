#!/bin/bash
# Applies the audit remediation code fixes for large files that exceed
# the GitHub Contents API single-call size limit.
#
# This script applies:
# - BA-02: UUID regex fix in src/index.ts (1 line)
# - F-01/F-02: manualTrialMode prop in frontend/src/App.tsx (1 line)
# - F-06: synthetic copy gating in frontend/src/App.tsx (1 line)
#
# Usage: bash scripts/apply-audit-remediation.sh
# Run from the repository root.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
PATCH_FILE="$SCRIPT_DIR/audit-remediation-code-fixes.patch"

cd "$REPO_ROOT"

if [ ! -f "$PATCH_FILE" ]; then
  echo "ERROR: Patch file not found: $PATCH_FILE"
  exit 1
fi

echo "Applying audit remediation code fixes..."
echo "  Patch: $PATCH_FILE"
echo ""

# Check if the patch is already applied (idempotent)
if git apply --check "$PATCH_FILE" 2>/dev/null; then
  git apply "$PATCH_FILE"
  echo "SUCCESS: Patch applied."
  echo ""
  echo "Changes applied:"
  echo "  - BA-02: UUID regex fix in src/index.ts:8355"
  echo "  - F-01/F-02: manualTrialMode prop in frontend/src/App.tsx:3043"
  echo "  - F-06: synthetic copy gating in frontend/src/App.tsx:1951"
elif git apply --check --reverse "$PATCH_FILE" 2>/dev/null; then
  echo "NOTE: Patch appears to already be applied. No changes made."
else
  echo "ERROR: Patch does not apply cleanly. Check for conflicts."
  git apply --check "$PATCH_FILE" || true
  exit 1
fi

echo ""
echo "Next steps:"
echo "  1. Run: npx tsc --noEmit"
echo "  2. Run: npm test"
echo "  3. Run: cd frontend && npx tsc --noEmit && npx vite build"
echo "  4. If all pass, commit and push."
