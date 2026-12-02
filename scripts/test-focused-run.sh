#!/usr/bin/env bash
# Internal body: test-focused.sh validates arguments and holds the run locks.
set -euo pipefail
# This shell retains the queue locks until the foreground body exits, even
# when its Python wrapper dies. Test descendants must not inherit them: a
# leaked fixture process is not a running test invocation.
trap 'exit 143' TERM
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 131' QUIT
(
for fd in ${OH_TEST_LOCK_FDS-}; do
  [[ $fd =~ ^[0-9]+$ ]] || exit 2
  exec {fd}>&-
done
unset OH_TEST_LOCK_FDS
repo=$(cd "$(dirname "$0")/.." && pwd)
cd "$repo"
area=$1 package=$2
shift 2
browser_args=("$@")
umask 077
# Keep Go's socket paths short, independently of the queue's lock location.
if [[ $area != browser ]]; then
  source "$repo/scripts/scratch.sh"
  oh_short_scratch_dir run_tmp ohf
  trap 'chmod -R u+w "$run_tmp" 2>/dev/null || true; rm -rf "$run_tmp"' EXIT
  trap 'exit 143' TERM
  trap 'exit 129' HUP
  trap 'exit 130' INT
  trap 'exit 131' QUIT
  export TMPDIR=$run_tmp
fi
# Schema tests need the pinned validator dependencies, not the host Python.
if [[ $area == go || $area == contracts ]]; then
  if [[ -z ${PYTHON-} ]]; then
    source "$repo/scripts/ci-python.sh"
    oh_ci_python PYTHON
  fi
  export PYTHON
  if [[ $PYTHON == */* ]]; then export PATH="$(dirname "$PYTHON"):$PATH"; fi
fi
case "$area" in
  web)
    echo 'Focused web checks; skipped: Playwright, Go, contracts, packaging, clean receipt.' >&2
    ./scripts/test-web-fast.sh;;
  browser)
    exec python3 "$repo/scripts/browser-focused.py" "${browser_args[@]}";;
  go)
    echo 'Focused Go checks; skipped: web, browser, contracts, packaging, clean receipt.' >&2
    # Daemon credential tests drive the pinned Pi SDK, including fresh worktrees.
    pi=internal/daemon/pi-device-test
    if [[ (-z $package || $package == ./internal/daemon || $package == ./internal/daemon/*) &&
          ! $pi/node_modules/.package-lock.json -nt $pi/package-lock.json ]]; then
      npm ci --prefix "$pi" --ignore-scripts --prefer-offline --no-audit --no-fund >&2
    fi
    # Match the gate's race detector so a focused pass cannot hide fixture races.
    if [[ -n $package ]]; then
      go test -race -timeout 20m -count=1 "$package"
    else
      go test -race -timeout 20m -count=1 ./internal/...
    fi;;
  contracts)
    echo 'Focused contract checks; skipped: web, browser, Go tests, packaging, clean receipt.' >&2
    ./scripts/check-generated.sh
    "$PYTHON" scripts/validate-contracts.py;;
esac
)
