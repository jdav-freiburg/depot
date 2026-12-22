#!/usr/bin/env bash
# Publishes a build to the gh-pages branch of `origin` and pushes it.
# Used by .github/workflows/docs.yml; see README "Deployment".
#
#   deploy-gh-pages.sh <build-dir>          latest (main) -> site root
#   deploy-gh-pages.sh <build-dir> <tag>    release       -> /<tag>/ + versions.json
#
# Other jobs (PR previews, other releases) may push to gh-pages at the same
# time. A rejected push is retried on top of the fresh branch tip.
set -euo pipefail

build=$(cd "${1:?build dir}" && pwd)
tag=${2:-}
here=$(cd "$(dirname "$0")" && pwd)
site=.gh-pages-site
attempts=5

for attempt in $(seq 1 "$attempts"); do
  git worktree remove --force "$site" 2>/dev/null || rm -rf "$site"
  git worktree prune

  if git ls-remote --exit-code --heads origin gh-pages >/dev/null; then
    git fetch --depth 1 origin +refs/heads/gh-pages:refs/remotes/origin/gh-pages
    git worktree add -q -B gh-pages "$site" origin/gh-pages
  else
    git branch -q -D gh-pages 2>/dev/null || true
    git worktree add -q --orphan -b gh-pages "$site"
  fi

  "$here/publish-gh-pages.sh" "$build" "$site" "$tag"

  git -C "$site" add -A
  if git -C "$site" diff --cached --quiet; then
    echo "Nothing changed"
    break
  fi
  git -C "$site" commit -q -m "docs: publish ${tag:-latest} from $(git rev-parse --short HEAD)"

  if git -C "$site" push -q origin gh-pages; then
    echo "Published ${tag:-latest}"
    break
  fi
  if [ "$attempt" -eq "$attempts" ]; then
    echo "Push rejected $attempts times, giving up" >&2
    exit 1
  fi
  echo "Push rejected (attempt $attempt), retrying on the new gh-pages tip"
  sleep $((attempt * 3))
done

git worktree remove --force "$site"
