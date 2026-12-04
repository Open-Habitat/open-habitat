#!/usr/bin/env bash
# Opt-in evidence that the server browser's managed Chrome policy reaches the
# host's installed Chrome and that this Chrome knows every policy in it.
# Chrome reads policy only from /etc/opt/chrome, so the test runs as root in a
# disposable rootless container that has its own /etc and borrows the host's
# /usr and Chrome read-only; nothing on the host is written.
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
chrome_dir=/opt/google/chrome
[[ -x $chrome_dir/google-chrome ]] || { echo "error: no Google Chrome in $chrome_dir" >&2; exit 2; }
source "$repo/scripts/scratch.sh"
oh_scratch_dir work oh-chrome-policy
# Compilation needs no socket paths; all disposable output stays under scratch.
export TMPDIR="$work"
trap 'rm -rf "$work"' EXIT
(cd "$repo"; CGO_ENABLED=0 go test -c -o "$work/host.test" ./internal/host)
"$chrome_dir/google-chrome" --version
timeout -k 10 300 podman run --rm --pull=never --network=none --user 0 \
  -v /usr:/usr:ro -v /etc/fonts:/etc/fonts:ro -v "$chrome_dir:$chrome_dir:ro" \
  -v "$work/host.test:/host.test:ro" \
  ubuntu:24.04 bash -euc '
export TMPDIR=/var/tmp
HOST_CHROME_POLICY_CONTAINER=1 /host.test -test.run "^TestServerBrowserChromePolicyContainer$" -test.v -test.timeout 4m
'
