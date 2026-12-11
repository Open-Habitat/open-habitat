#!/usr/bin/env bash
# Check a build-iron-runtime.sh output against the carried pin, with no
# network: changed build inputs are refused before any build, and the built
# binary is exactly what the receipt and artifacts.sha256 name.
set -euo pipefail
umask 077
repo=$(cd "$(dirname "$0")/.." && pwd)
[[ $# == 1 && -d $1 ]] || { echo 'usage: test-iron-runtime.sh BUILD_OUTPUT_DIRECTORY' >&2; exit 2; }
case $(uname -m) in x86_64) arch=amd64;; aarch64) arch=arm64;; *) exit 2;; esac
artifact=$(cd "$1/linux-$arch" && pwd -P)
source "$repo/scripts/scratch.sh"
oh_scratch_dir work iron-proof
trap 'rm -rf -- "$work"' EXIT
# Exercise the real entrypoint on disposable copies. The check must reject
# changed bytes before it needs a builder, network, or output directory.
mkdir -p "$work/drift/scripts" "$work/drift/runtime"
cp "$repo/scripts/build-iron-runtime.sh" "$work/drift/scripts/"
cp -R "$repo/runtime/iron-proxy" "$work/drift/runtime/"
for input in pin.sh build-in-container.sh; do
  copied=$work/drift/runtime/iron-proxy/$input
  printf '\n# intentional checksum drift\n' >> "$copied"
  if bash "$work/drift/scripts/build-iron-runtime.sh" "$work/rejected" >"$work/drift.log" 2>&1 ||
    [[ -e $work/rejected ]] || ! grep -Fxq "$input: FAILED" "$work/drift.log"; then
    printf 'did not reject drift in %s\n' "$input" >&2
    exit 1
  fi
  cp "$repo/runtime/iron-proxy/$input" "$copied"
done
printf '%s\n' 'PASS source pin and build script checksum drift refuse build'

expected=$(awk '$2 == "iron-proxy" && NF == 2 { print $1 }' "$artifact/build-receipt.txt")
[[ $expected =~ ^[0-9a-f]{64}$ ]] || { echo 'invalid artifact digest in build receipt' >&2; exit 1; }
(cd "$artifact" && printf '%s  iron-proxy\n' "$expected" | sha256sum --strict -c)
pinned=$(awk -v t="linux-$arch/iron-proxy" '$2 == t { print $1 }' "$repo/runtime/iron-proxy/artifacts.sha256")
[[ $pinned == "$expected" ]] || { echo 'the built iron-proxy is not the pinned one' >&2; exit 1; }
printf 'PASS linux-%s sha256:%s is the pinned binary\n' "$arch" "$expected"
