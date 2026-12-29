#!/usr/bin/env bash
set -euo pipefail
repo=$(cd -- "$(dirname -- "$0")/.." && pwd)
pi="$repo/internal/daemon/pi-device-test"
core="$repo/runtime/core"
patcher="$repo/scripts/core-runtime-build.py"
marker="$pi/node_modules/.habitat-bridge-patched"
if [[ ${1:-} == --clean || ! $marker -nt $pi/package.json || ! $marker -nt $pi/package-lock.json ||
      ! $marker -nt $core/bridge-patch.json || ! $marker -nt $core/pi-auth-patch.json || ! $marker -nt $patcher ||
      ! $marker -nt $pi/node_modules/.package-lock.json ]]; then
  npm ci --prefix "$pi" --ignore-scripts --prefer-offline --no-audit --no-fund >&2
  python3 "$patcher" --patch-bridge "$pi/node_modules" "$core"
  touch "$marker"
fi
