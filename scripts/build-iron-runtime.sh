#!/usr/bin/env bash
# Build qualification artifacts only. Does not publish or install anything.
set -euo pipefail
umask 077
repo=$(cd "$(dirname "$0")/.." && pwd)
[[ $# == 1 && $1 == /* && ! -e $1 ]] || { echo 'usage: build-iron-runtime.sh NEW_ABSOLUTE_OUTPUT_DIRECTORY' >&2; exit 2; }
parent=$(cd -- "$(dirname -- "$1")" && pwd -P)
out=$parent/$(basename -- "$1")
inputs=$repo/runtime/iron-proxy
(cd "$inputs" && sha256sum --strict -c inputs.sha256)
[[ $(podman info --format '{{.Host.Security.Rootless}}') == true ]] || { echo 'rootless Podman required' >&2; exit 2; }
image=$(timeout 360 "$repo/scripts/runtime-builder-image.sh")
stage=$(mktemp -d -- "$parent/.iron-build.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT
timeout -k 15s 1200s podman run --rm --pull=never --network=slirp4netns --user 0 \
  -v "$inputs:/inputs:ro" -v "$stage:/output" "$image" \
  bash /inputs/build-in-container.sh "$image"
mv -Tn -- "$stage" "$out"
[[ ! -e $stage ]] || { echo "output already exists: $out" >&2; exit 1; }
printf '%s\n' "$out"
