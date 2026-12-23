#!/usr/bin/env bash
# Disposable, networkless rootless Linux proof; never mounts a real home.
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
art=${OH_PI_ARTIFACT_DIR:?set OH_PI_ARTIFACT_DIR to the directory containing the pinned Node and Pi archives}
[[ $(id -u) != 0 ]] || { echo 'rootless invocation required' >&2; exit 1; }
command -v podman >/dev/null
[[ $(podman info --format '{{.Host.Security.Rootless}}') == true ]]
# From the built amd64 core payload/runtime: tar --sort=name --mtime=@0
# --owner=0 --group=0 --numeric-owner -cf - node_modules | gzip -1n
for spec in 'd97f6cf3dcda8aac8401ffc168b0e6b6debb387a10816752e40e4bc88de33fa2 node-v22.24.0-linux-x64.tar.xz' 'e389393a23180c9889bf647c1ede59c9be634535806250b2e18e9364b4b3b289 pi-node-modules.tar.gz'; do
  read -r digest name <<< "$spec"
  [[ $(sha256sum "$art/$name" | cut -d' ' -f1) == "$digest" ]] || { echo 'pinned artifact missing or changed' >&2; exit 1; }
done
image=${OH_PI_CONTROLLER_IMAGE:-localhost/open-habitat-vm-tools:prereq}
podman image exists "$image" || { echo 'offline prerequisite image unavailable' >&2; exit 1; }
[[ -x $repo/.tools/go/bin/go ]] && go=$repo/.tools/go/bin/go || go=$(command -v go || true)
[[ -x $go ]] || { echo 'Go unavailable; run scripts/bootstrap-tools.sh or provide Go on PATH' >&2; exit 1; }
source "$repo/scripts/scratch.sh"
TMPDIR=$(oh_scratch_root); export TMPDIR
mkdir -p "$repo/.cache"
"$go" build -o "$repo/.cache/real-pi-controller" ./cmd/open-habitat
chmod 755 "$repo/.cache/real-pi-controller"
podman run --rm --pull=never --network none --cap-drop=ALL --cap-add=SETUID --cap-add=SETGID --cap-add=CHOWN --cap-add=FOWNER --cap-add=DAC_OVERRIDE --cap-add=KILL --cap-add=NET_BIND_SERVICE \
  -v "$repo/.cache/real-pi-controller:/fixture/product:ro" \
  -v "$repo/test/real-pi-controller.py:/fixture/proof.py:ro" \
  -v "$repo/test/vm/fake-gh.py:/fixture/gh.py:ro" -v "$repo/test/vm/fake-git.py:/fixture/git.py:ro" \
  -v "$repo/test/vm/fake-provider.py:/fixture/provider.py:ro" \
  -v "$repo/internal/daemon/pi_device_helper.mjs:/fixture/helper.mjs:ro" \
  -v "$art/node-v22.24.0-linux-x64.tar.xz:/fixture/node.tar.xz:ro" \
  -v "$art/pi-node-modules.tar.gz:/fixture/pi.tar.gz:ro" \
  "$image" /usr/bin/python3 /fixture/proof.py
