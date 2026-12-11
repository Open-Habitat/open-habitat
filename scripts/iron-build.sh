#!/usr/bin/env bash
# Print a build-iron-runtime.sh output whose binaries are the pinned ones,
# reusing one below CACHE_PARENT or building it there. The packager checks the
# pins again, so a cache entry is a convenience, never a trusted input.
set -euo pipefail
umask 077
repo=$(cd "$(dirname "$0")/.." && pwd)
[[ $# == 1 && $1 == /* ]] || { echo 'usage: iron-build.sh ABSOLUTE_CACHE_PARENT' >&2; exit 2; }
inputs=$repo/runtime/iron-proxy
# The cache key names inputs.sha256, not the files, so check the files first:
# a source changed without its checksum must not be served from the cache.
(cd "$inputs" && sha256sum --strict --quiet -c inputs.sha256) >&2
mkdir -p -- "$1"
key=$(cat "$inputs/inputs.sha256" "$inputs/artifacts.sha256" | sha256sum | cut -c1-32)
out=$1/iron-$key
pinned() { [[ -d $out ]] && (cd "$out" && sha256sum --strict --quiet -c "$inputs/artifacts.sha256") >/dev/null 2>&1; }
if ! pinned; then
  [[ ! -e $out ]] || { echo "error: $out exists but does not hold the pinned iron-proxy; remove it" >&2; exit 1; }
  # A concurrent caller may win the final rename; its output is then the one to check.
  "$repo/scripts/build-iron-runtime.sh" "$out" >&2 || pinned || exit 1
  pinned || { echo 'error: the built iron-proxy differs from runtime/iron-proxy/artifacts.sha256' >&2; exit 1; }
fi
printf '%s\n' "$out"
