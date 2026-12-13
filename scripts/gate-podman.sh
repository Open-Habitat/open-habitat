#!/usr/bin/env bash
# Invoked as podman only by the gate's Iron build, and directly for teardown.
set -euo pipefail
: "${OH_GATE_SCRATCH:?private gate scratch required}"
graph=$OH_GATE_SCRATCH/podman-graph
run=$OH_GATE_SCRATCH/podman-run
if [[ ${1-} == cleanup && ! -e $graph && ! -L $graph && ! -e $run && ! -L $run ]]; then
  exit 0
fi
: "${OH_GATE_PODMAN:?local Podman executable required}"
(( EUID != 0 )) || { echo 'error: the gate requires rootless Podman' >&2; exit 1; }
for path in "$graph" "$run"; do
  if [[ -L $path || ( -e $path && ! -d $path ) ]]; then
    echo "error: unsafe gate Podman store: $path" >&2
    exit 1
  fi
done
# Keep the normal per-user namespace, but do not inherit store or remote
# connection overrides. In particular libpod's static and volume paths must
# derive from our graph root, not from an inherited containers.conf.
unset CONTAINER_HOST CONTAINER_CONNECTION STORAGE_DRIVER STORAGE_OPTS
export CONTAINERS_STORAGE_CONF=/dev/null CONTAINERS_CONF=/dev/null CONTAINERS_CONF_OVERRIDE=/dev/null
# runtime-builder-image.sh normally chooses the host scratch base. Downloads
# for this disposable store belong to the same gate as the extracted layers.
export TMPDIR=$OH_GATE_SCRATCH
podman=("$OH_GATE_PODMAN" --remote=false --root "$graph" --runroot "$run")
if [[ ${1-} != cleanup ]]; then
  exec "${podman[@]}" "$@"
fi
# Image layers can contain 0700 directories owned by mapped UIDs. Delete
# precisely the stores we supplied to the builder, in the same namespace.
exec "${podman[@]}" unshare bash -ec '
  if [[ $CONTAINERS_GRAPHROOT != "$1" || $CONTAINERS_RUNROOT != "$2" ]]; then
    echo "error: Podman reported different storage roots; refusing gate store cleanup" >&2
    exit 1
  fi
  # The rootless overlay driver can self-bind this directory in its mount
  # namespace. Refuse live layer mounts (or any other mount in either store)
  # rather than recursing into them or force-unmounting anything.
  overlay_bind=false
  while read -r _ _ _ _ encoded_target _; do
    printf -v target "%b" "$encoded_target"
    case $target in
      "$1/overlay")
        if $overlay_bind; then
          echo "error: stacked overlay mounts in gate store" >&2
          exit 1
        fi
        overlay_bind=true;;
      "$1"|"$1/"*|"$2"|"$2/"*)
        printf "error: mounted path in gate Podman store: %s\n" "$target" >&2
        exit 1;;
    esac
  done </proc/self/mountinfo
  if $overlay_bind; then umount -- "$1/overlay"; fi
  rm -rf --one-file-system -- "$1" "$2"
' bash "$graph" "$run"
