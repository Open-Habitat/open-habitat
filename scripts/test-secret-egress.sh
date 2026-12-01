#!/usr/bin/env bash
# Secret-egress companion experiment: pinned iron-proxy (stock and with the
# Unix-listener patch in test/secret-egress/) under synthetic person,
# companion and site-holder UIDs in a disposable, networkless rootless Podman
# container. Nothing is installed on the host: the iron-proxy source and
# binaries live in a fresh scratch directory removed on exit, and the
# container's users, CAs, sockets and fake internet vanish with it.
#
# Usage: scripts/test-secret-egress.sh [--keep-output FILE]
# Exit 0 when every check matches its expectation (known gaps included).
set -euo pipefail
umask 077
repo=$(cd "$(dirname "$0")/.." && pwd)
# A scratch git init must never inherit a caller's GIT_DIR (hooks, bisect).
unset $(git rev-parse --local-env-vars)
iron_repo=https://github.com/ironsh/iron-proxy.git
iron_tag=v0.61.0
iron_commit=0250cd313d24e45a8f244aed14679cab2bf9c6ce
image=mcr.microsoft.com/playwright@sha256:a0f4498920a5dbac63196d9140ed738ef00470f27e2e74029abd8850b7bd5717
keep=
case ${1:-} in
  --keep-output) keep=${2:?--keep-output needs a file}; [[ -n $keep ]] ;;
  '') ;;
  -h|--help) sed -n '2,10p' "$0"; exit 0 ;;
  *) echo "unknown argument: $1" >&2; exit 2 ;;
esac
for tool in git go podman timeout; do
  command -v "$tool" >/dev/null || { echo "missing $tool" >&2; exit 2; }
done
[[ $(podman info --format '{{.Host.Security.Rootless}}' 2>/dev/null) == true ]] || { echo 'rootless podman unavailable' >&2; exit 2; }

base=${OH_SCRATCH:-/var/tmp/agent-scratch}
mkdir -p "$base"
work=$(mktemp -d "$base/secret-egress.XXXXXXXX")
cleanup(){ chmod -R u+w -- "$work" 2>/dev/null || :; rm -rf -- "$work"; }
trap cleanup EXIT
export TMPDIR=$work/tmp GOFLAGS=-trimpath CGO_ENABLED=0
mkdir -p "$TMPDIR" "$work/bin"

src=$work/iron-proxy
git init -q "$src"
timeout 300 git -C "$src" fetch -q --depth 1 "$iron_repo" "refs/tags/$iron_tag"
git -C "$src" checkout -q FETCH_HEAD
[[ $(git -C "$src" rev-parse HEAD) == "$iron_commit" ]] || { echo "iron-proxy $iron_tag is not $iron_commit" >&2; exit 1; }
grep -q 'Apache License' "$src/LICENSE" && grep -q 'Version 2.0' "$src/LICENSE" || { echo 'unexpected iron-proxy licence' >&2; exit 1; }
(cd "$src" && timeout 900 go build -o "$work/bin/iron-stock" ./cmd/iron-proxy)
git -C "$src" apply "$repo/test/secret-egress/iron-unix-listener.patch"
(cd "$src" && timeout 900 go build -o "$work/bin/iron-patched" ./cmd/iron-proxy)
# The lab's synthetic UIDs read the fixtures; a private checkout umask must
# not decide that, so they run from a world-readable copy.
cp -R "$repo/test/secret-egress" "$work/src"
chmod 755 "$work" "$work/bin" "$work/bin/"*
chmod -R a+rX "$work/src"

podman image exists "$image" || timeout 900 podman pull -q "$image" >/dev/null
out=$work/lab.out
set +e
timeout -k 10s 600s podman run --rm --network none --user 0 --pids-limit 1024 --memory 3g \
  -v "$work/bin:/opt/lab/bin:ro" -v "$work/src:/opt/lab/src:ro" \
  -e OH_LAB_DEBUG="${OH_LAB_DEBUG:-}" "$image" timeout 540 python3 -I /opt/lab/src/lab.py >"$out" 2>&1
rc=$?
set -e
cat "$out"
if [[ -n $keep ]]; then cp -- "$out" "$keep"; fi
exit "$rc"
