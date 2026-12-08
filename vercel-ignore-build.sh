#!/usr/bin/env bash
# Vercel Ignored Build Step for PKE.
# Exit 0 skips the build; exit 1 or any other non-zero result builds.
set -euo pipefail

previous_sha="${VERCEL_GIT_PREVIOUS_SHA:-}"
head_sha="${VERCEL_GIT_COMMIT_SHA:-}"
owner="${VERCEL_GIT_REPO_OWNER:-koenbroto25}"
repo="${VERCEL_GIT_REPO_SLUG:-PKE-Export-Platform}"

if [[ -z "$head_sha" ]]; then
  echo "PKE: commit SHA unavailable; fail open to build."
  exit 1
fi

# Vercel may omit PREVIOUS_SHA when no successful deployment exists yet.
# In that case compare this commit to its first Git parent via GitHub API.
if [[ -z "$previous_sha" ]]; then
  commit_url="https://api.github.com/repos/${owner}/${repo}/commits/${head_sha}"
  commit_json="$(curl -fsSL "$commit_url")" || {
    echo "PKE: GitHub commit lookup unavailable; fail open to build."
    exit 1
  }
  previous_sha="$(node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);process.stdout.write(j.parents?.[0]?.sha||"")}catch{}})' <<< "$commit_json")"
  if [[ -z "$previous_sha" ]]; then
    echo "PKE: first-parent SHA unavailable; fail open to build."
    exit 1
  fi
  echo "PKE: no previous successful deployment SHA; comparing commit to first parent."
fi

compare_url="https://api.github.com/repos/${owner}/${repo}/compare/${previous_sha}...${head_sha}"
compare_json="$(curl -fsSL "$compare_url")" || {
  echo "PKE: GitHub compare unavailable; fail open to build."
  exit 1
}

if grep -Eq '"filename"[[:space:]]*:[[:space:]]*"(src/|api/|migrations/|frontend/|scripts/|package|vercel.json)' <<< "$compare_json"; then
  echo "PKE: runtime/build input changed; proceed with build."
  exit 1
fi

echo "PKE: no runtime/build input changed; skip build."
exit 0
