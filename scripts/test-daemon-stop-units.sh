#!/usr/bin/env bash
# Disposable rootless container with systemd as PID 1: what a daemon stop does
# to a running turn under the shipped unit, and (`restart`) whether a restart
# or a hard kill ends with a serving daemon. Never mounts a real home.
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
art=${OH_PI_ARTIFACT_DIR:?set OH_PI_ARTIFACT_DIR to the directory containing the pinned Node archive}
expect=${1:-marked}
[[ $expect == marked || $expect == unmarked || $expect == restart ]] || { echo 'usage: test-daemon-stop-units.sh [marked|unmarked|restart]' >&2; exit 2; }
[[ $(id -u) != 0 ]] || { echo 'rootless invocation required' >&2; exit 1; }
command -v podman >/dev/null
[[ $(podman info --format '{{.Host.Security.Rootless}}') == true ]]
node=node-v22.24.0-linux-x64.tar.xz
[[ $(sha256sum "$art/$node" | cut -d' ' -f1) == d97f6cf3dcda8aac8401ffc168b0e6b6debb387a10816752e40e4bc88de33fa2 ]] || { echo 'pinned artifact missing or changed' >&2; exit 1; }
modules=$repo/internal/daemon/pi-device-test/node_modules
[[ -f $modules/.habitat-bridge-patched ]] || { echo 'pinned Pi test dependencies missing; run scripts/prepare-pi-test-deps.sh' >&2; exit 1; }
# The daemon refuses a runtime its account could not read or that anyone but
# root could write: a copy with the installed runtime's modes, made once.
stage=$repo/.cache/daemon-stop-units-runtime
if [[ ! -f $stage/.staged || $modules/.habitat-bridge-patched -nt $stage/.staged ]]; then
  [[ ! -e $stage ]] || rm -r -- "$stage"
  mkdir -p "$stage"
  cp -r "$modules" "$stage/node_modules"
  chmod -R u=rwX,go=rX "$stage" && chmod go-w "$stage"
  touch "$stage/.staged"
fi
image=${OH_DAEMON_STOP_IMAGE:-localhost/open-habitat-daemon-stop-units:1}
podman image exists "$image" || podman build -q -t "$image" -f "$repo/test/daemon-stop-units/Containerfile" "$repo/test/daemon-stop-units" >/dev/null
source "$repo/scripts/scratch.sh"
TMPDIR=$(oh_scratch_root); export TMPDIR
# OH_DAEMON_STOP_BINARY runs another build of the product, for example an
# earlier commit's, to see what its stop leaves behind (`unmarked`).
binary=${OH_DAEMON_STOP_BINARY:-}
if [[ -z $binary ]]; then
  [[ -x $repo/.tools/go/bin/go ]] && go=$repo/.tools/go/bin/go || go=$(command -v go || true)
  [[ -x $go ]] || { echo 'Go unavailable; run scripts/bootstrap-tools.sh or provide Go on PATH' >&2; exit 1; }
  mkdir -p "$repo/.cache"
  binary=$repo/.cache/daemon-stop-units
  (cd "$repo" && "$go" build -o "$binary" ./cmd/open-habitat)
  chmod 755 "$binary"
fi
name=oh-daemon-stop-$$
cleanup(){ podman rm -f -t 0 "$name" >/dev/null 2>&1 || true; }
trap cleanup EXIT
# CAP_SYS_ADMIN, inside the rootless user namespace only, is what lets the
# container's systemd give the unit its own mounts (BindPaths, PrivateTmp).
podman run -d --rm --name "$name" --pull=never --network none --systemd=always --cap-add SYS_ADMIN \
  -v "$binary:/fixture/product:ro" \
  -v "$repo/test/daemon-stop-units/proof.py:/fixture/proof.py:ro" \
  -v "$repo/systemd:/fixture/systemd:ro" \
  -v "$stage/node_modules:/opt/open-habitat/fixture-pi/node_modules:ro" \
  -v "$art/$node:/fixture/node.tar.xz:ro" \
  "$image" >/dev/null
for _ in $(seq 1 60); do
  state=$(podman exec "$name" systemctl is-system-running 2>/dev/null || true)
  [[ $state == running || $state == degraded ]] && break
  sleep 1
done
status=0
timeout -k 10s 420s podman exec "$name" /usr/bin/python3 /fixture/proof.py "$expect" || status=$?
if [[ $status -ne 0 && -n ${OH_DAEMON_STOP_DEBUG:-} ]]; then
  podman exec "$name" journalctl --no-pager -n 80 -u "open-habitat-daemon@agent-a.service" >&2 || true
fi
exit $status
