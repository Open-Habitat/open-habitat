#!/usr/bin/env bash
# Qualify the native artifact from build-iron-runtime.sh, with no network.
set -euo pipefail
umask 077
repo=$(cd "$(dirname "$0")/.." && pwd)
[[ $# == 1 && -d $1 ]] || { echo 'usage: test-iron-runtime.sh BUILD_OUTPUT_DIRECTORY' >&2; exit 2; }
case $(uname -m) in x86_64) arch=amd64;; aarch64) arch=arm64;; *) exit 2;; esac
artifact=$(cd "$1/linux-$arch" && pwd -P)
[[ $(podman info --format '{{.Host.Security.Rootless}}') == true ]] || { echo 'rootless Podman required' >&2; exit 2; }
source "$repo/scripts/scratch.sh"
oh_scratch_dir work iron-proof
trap 'rm -rf -- "$work"' EXIT
# Exercise the real entrypoint on disposable copies. The check must reject
# changed bytes before it needs a builder, network, or output directory.
mkdir -p "$work/drift/scripts" "$work/drift/runtime"
cp "$repo/scripts/build-iron-runtime.sh" "$work/drift/scripts/"
cp -R "$repo/runtime/iron-proxy" "$work/drift/runtime/"
for input in pin.sh patches/0002-bind-https-origin.patch; do
  copied=$work/drift/runtime/iron-proxy/$input
  printf '\n# intentional checksum drift\n' >> "$copied"
  if bash "$work/drift/scripts/build-iron-runtime.sh" "$work/rejected" >"$work/drift.log" 2>&1 ||
    [[ -e $work/rejected ]] || ! grep -Fxq "$input: FAILED" "$work/drift.log"; then
    printf 'did not reject drift in %s\n' "$input" >&2
    exit 1
  fi
  cp "$repo/runtime/iron-proxy/$input" "$copied"
done
printf '%s\n' 'PASS source pin and patch checksum drift refuse build'

mkdir "$work/bin" "$work/src"
install -m 755 "$artifact/iron-proxy" "$work/bin/iron-proxy"
expected=$(awk '$2 == "iron-proxy" && NF == 2 { print $1 }' "$artifact/build-receipt.txt")
[[ $expected =~ ^[0-9a-f]{64}$ ]] || { echo 'invalid artifact digest in build receipt' >&2; exit 1; }
(cd "$work/bin" && printf '%s  iron-proxy\n' "$expected" | sha256sum --strict -c)
printf 'Qualified input: linux-%s sha256:%s\n' "$arch" "$expected"
install -m 644 "$repo/test/secret-egress/"{qualify,lab,fixtures}.py "$work/src/"
chmod 755 "$work/bin" "$work/src"
image=$(timeout 360 "$repo/scripts/runtime-builder-image.sh")
timeout -k 10s 150s podman run --rm --pull=never --network none --user 0 --pids-limit 256 \
  -v "$work/bin:/opt/lab/bin:ro" -v "$work/src:/opt/lab/src:ro" \
  "$image" python3 -B /opt/lab/src/qualify.py
