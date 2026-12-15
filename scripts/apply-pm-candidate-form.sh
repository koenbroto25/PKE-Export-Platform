#!/bin/bash
# Applies the PM candidate provisioning form to frontend/src/App.tsx
#
# This adds a "Tambah Calon PM" (Add PM Candidate) form to the PM Governance page,
# allowing Platform Admin to pre-provision PM candidates (name + email) who can
# later be appointed as PM once they sign up via Neon Auth and are activated.
#
# Usage: bash scripts/apply-pm-candidate-form.sh
# Run from the repository root.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
PATCH_FILE="$SCRIPT_DIR/pm-candidate-form.patch"

cd "$REPO_ROOT"

if [ ! -f "$PATCH_FILE" ]; then
  echo "ERROR: Patch file not found: $PATCH_FILE"
  exit 1
fi

echo "Applying PM candidate provisioning form patch..."
echo "  Patch: $PATCH_FILE"
echo ""

if git apply --check "$PATCH_FILE" 2>/dev/null; then
  git apply "$PATCH_FILE"
  echo "SUCCESS: Patch applied."
  echo ""
  echo "Changes applied to frontend/src/App.tsx:"
  echo "  - Added 'Tambah Calon PM' form (collapsible) to Global PM Appointment card"
  echo "  - Form provisions PM candidates via POST /admin/users/provision"
  echo "  - Shows pool of pending candidates with status (Pending Auth / Linked / Active)"
  echo "  - Warning shown when no active+linked candidates exist for appointment"
  echo ""
  echo "Next steps:"
  echo "  1. cd frontend && npx tsc --noEmit"
  echo "  2. npx vite build"
  echo "  3. Commit and push"
elif git apply --check --reverse "$PATCH_FILE" 2>/dev/null; then
  echo "NOTE: Patch appears to already be applied. No changes made."
else
  echo "ERROR: Patch does not apply cleanly. Check for conflicts."
  git apply --check "$PATCH_FILE" || true
  exit 1
fi
