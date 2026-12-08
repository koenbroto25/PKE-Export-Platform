#!/usr/bin/env bash
# Vercel Ignored Build Step for PKE.
# Exit 0 skips the deployment build; exit 1 or any other non-zero result builds.
set -euo pipefail

previous_sha="${VERCEL_GIT_PREVIOUS_SHA:-}"
commit_message="${VERCEL_GIT_COMMIT_MESSAGE:-}"

# No successful deployment exists yet: only skip a clearly documentation-only
# first commit. All other first deployments fail open and must build.
if [[ -z "$previous_sha" ]]; then
  if [[ "$commit_message" == docs* ]]; then
    echo "PKE: documentation-only commit; skipping build."
    exit 0
  fi
  echo "PKE: no previous successful deployment SHA; fail open to build."
  exit 1
fi

head_sha="${VERCEL_GIT_COMMIT_SHA:-}"
owner="${VERCEL_GIT_REPO_OWNER:-koenbroto25}"
repo="${VERCEL_GIT_REPO_SLUG:-PKE-Export-Platform}"
if [[ -z "$head_sha" ]]; then
  echo "PKE: commit SHA unavailable; fail open to build."
  exit 1
fi

compare_url="https://api.github.com/repos/${owner}/${repo}/compare/${previous_sha}...${head_sha}"
compare_json="$(curl -fsSL "$compare_url")" || {
  echo "PKE: GitHub compare unavailable; fail open to build."
  exit 1
}

if grep -Eq '"filename"[[:space:]]*:[[:space:]]*"(src/|api/|migrations/|frontend/|scripts/|package|vercel\\.json)' <<< "$compare_json"; then exit 1; fi
  echo "PKE: runtime/build input changed; proceed with build."
  exit 1
fi

echo "PKE: no runtime/build input changed; skip build."
exit 0
