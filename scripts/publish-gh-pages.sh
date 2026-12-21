#!/usr/bin/env bash
# Copies a finished build into a checkout of the gh-pages branch.
# Used by .github/workflows/docs.yml; see README "Deployment".
#
#   publish-gh-pages.sh <build-dir> <site-dir>          latest (main) -> site root
#   publish-gh-pages.sh <build-dir> <site-dir> <tag>    release       -> <site>/<tag>/
#
# The root publish replaces everything in the site root except what other
# deploys own: release folders (v<digit>*), pr-preview/ and versions.json.
set -euo pipefail

build=${1:?build dir}
site=${2:?site dir}
tag=${3:-}
here=$(cd "$(dirname "$0")" && pwd)

[ -f "$build/index.html" ] || { echo "no index.html in $build" >&2; exit 1; }

if [ -z "$tag" ]; then
  find "$site" -mindepth 1 -maxdepth 1 \
    ! -name .git ! -name 'v[0-9]*' ! -name pr-preview ! -name versions.json \
    -exec rm -rf {} +
  cp -a "$build/." "$site/"
else
  case "$tag" in
    v[0-9]*) ;;
    *) echo "tag must look like v1.2.3, got '$tag'" >&2; exit 1 ;;
  esac
  rm -rf "${site:?}/$tag"
  mkdir -p "$site/$tag"
  cp -a "$build/." "$site/$tag/"
  node "$here/update-versions.mjs" "$site/versions.json" "$tag"
fi
