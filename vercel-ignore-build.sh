#!/usr/bin/env bash
# Vercel Ignored Build Step for PKE.
# Exit 0 skips this commit's build; exit 1 or any other non-zero result builds.
# PKE_FORCE_BUILD=true is the explicit release override.
set -euo pipefail

if [[ "${PKE_FORCE_BUILD:-false}" == "true" ]]; then
  echo "PKE: explicit release override; proceed with build."
  exit 1
fi

head_sha="${VERCEL_GIT_COMMIT_SHA:-}"
owner="${VERCEL_GIT_REPO_OWNER:-koenbroto25}"
repo="${VERCEL_GIT_REPO_SLUG:-PKE-Export-Platform}"
if [[ -z "$head_sha" ]]; then
  echo "PKE: commit SHA unavailable; fail open to build."
  exit 1
fi

# Compare the pushed commit with its first parent, not the last deployment SHA.
# This makes documentation-only commits skippable even while no successful
# deployment baseline exists. A release must use PKE_FORCE_BUILD=true if needed.
commit_url="https://api.github.com/repos/${owner}/${repo}/commits/${head_sha}"
commit_json="$(curl -fsSL "$commit_url")" || {
  echo "PKE: GitHub commit lookup unavailable; fail open to build."
  exit 1
}
parent_sha="$(node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);process.stdout.write(j.parents?.[0]?.sha||"")}catch{}})' <<< "$commit_json")"
if [[ -z "$parent_sha" ]]; then
  echo "PKE: first-parent SHA unavailable; fail open to build."
  exit 1
fi

compare_url="https://api.github.com/repos/${owner}/${repo}/compare/${parent_sha}...${head_sha}"
compare_json="$(curl -fsSL "$compare_url")" || {
  echo "PKE: GitHub compare unavailable; fail open to build."
  exit 1
}

if grep -Eq '"filename"[[:space:]]*:[[:space:]]*"(src/|api/|migrations/|frontend/|scripts/|package|vercel.json|Dockerfile|[^"]*lock)' <<< "$compare_json"; then
  echo "PKE: runtime/build input changed in this commit; proceed with build."
  exit 1
fi

echo "PKE: documentation-only/non-runtime commit; skip build."
exit 0
