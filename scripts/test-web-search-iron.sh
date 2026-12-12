#!/usr/bin/env bash
# End-to-end proof for the web search key and the model-provider API keys
# behind iron (ADR 0044), on this machine and without network: the pinned iron-proxy run by a transient systemd
# user unit with the service's sandbox and the product's own `iron exec`, the
# gateway's store and a person's daemon saving a key and token as in
# production, and real Pi from a core runtime searching, as a conversation and
# as a Taskfleet worker's launcher does, through a synthetic model and a
# synthetic search service; for model keys, real Pi takes a turn on Anthropic
# and on OpenAI against synthetic providers. It asserts the search works through the token and
# that the real key is in no file, environment, conversation or log the
# person's account reaches. See test/web-search-iron/lab_linux_test.go.
#
# Usage: scripts/test-web-search-iron.sh --iron-proxy PATH [--core-runtime DIR]
#   --iron-proxy    the pinned iron-proxy binary (scripts/build-iron-runtime.sh
#                   output); its digest is checked against runtime/iron-proxy/artifacts.sha256
#   --core-runtime  a built core runtime's runtime/ directory (default: the
#                   installed one, read only)
set -euo pipefail
umask 077
repo=$(cd "$(dirname "$0")/.." && pwd)
iron=
core=/opt/open-habitat/current/payloads/core/runtime
while (($#)); do
  case $1 in
    --iron-proxy) iron=${2:?}; shift 2 ;;
    --core-runtime) core=${2:?}; shift 2 ;;
    *) sed -n '2,16p' "$0"; exit 2 ;;
  esac
done
[[ -x $iron ]] || { echo 'error: --iron-proxy must name the built pinned iron-proxy' >&2; exit 2; }
[[ -x $core/bin/node && -d $core/node_modules/@earendil-works ]] || { echo "error: $core is not a core runtime" >&2; exit 2; }
case $(uname -m) in x86_64) arch=amd64;; aarch64) arch=arm64;; *) exit 2;; esac
want=$(awk -v t="linux-$arch/iron-proxy" '$2 == t { print $1 }' "$repo/runtime/iron-proxy/artifacts.sha256")
[[ $(sha256sum "$iron" | cut -d' ' -f1) == "$want" ]] || { echo 'error: that iron-proxy is not the pinned one' >&2; exit 1; }
systemd-run --user --quiet --wait --collect -p Type=oneshot /bin/true || { echo 'error: no systemd user manager' >&2; exit 2; }
source "$repo/scripts/scratch.sh"
oh_scratch_dir work wsi
trap 'rm -rf -- "$work"' EXIT
export TMPDIR=$work
timeout 600 go build -o "$work/open-habitat" "$repo/cmd/open-habitat"
# The runtime the lab runs Pi from: the given one, with the product's own
# loaders and launcher in place of its copies.
rt=$work/runtime
mkdir "$rt" "$rt/web-search" "$rt/model-keys" "$rt/agent-bin"
for entry in "$core"/*; do
  case $(basename "$entry") in web-search|model-keys|agent-bin) ;; *) ln -s "$entry" "$rt/$(basename "$entry")" ;; esac
done
cp "$repo/runtime/core/web-search-loader.mjs" "$rt/web-search/extension.mjs"
cp "$repo/runtime/core/model-keys-loader.mjs" "$rt/model-keys/extension.mjs"
mkdir -p "$rt/model-keys/providerregistry"
cp "$repo/runtime/core/providerregistry/routes.json" "$rt/model-keys/providerregistry/routes.json"
cp "$repo/runtime/core/agent-bin/pi" "$rt/agent-bin/pi"
chmod 755 "$rt/agent-bin/pi"
cd "$repo"
OH_WEB_SEARCH_LAB=1 OH_BINARY=$work/open-habitat OH_IRON_BINARY=$iron OH_CORE_RUNTIME=$rt \
  timeout 600 go test ./test/web-search-iron -count=1 -v
