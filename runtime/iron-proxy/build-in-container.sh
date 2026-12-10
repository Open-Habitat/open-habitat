#!/usr/bin/env bash
set -euo pipefail
umask 077
image=$1
source /inputs/pin.sh
case $(uname -m) in
  x86_64) host=amd64; go_sha=$go_amd64_sha;;
  aarch64) host=arm64; go_sha=$go_arm64_sha;;
  *) echo 'unsupported builder architecture' >&2; exit 2;;
esac
cd "$(mktemp -d /var/tmp/iron.XXXXXXXX)"
export HOME=$PWD/home TMPDIR=$PWD/tmp GOMODCACHE=$PWD/modules GOCACHE=$PWD/cache
mkdir "$HOME" "$TMPDIR"
export GOENV=off GOWORK=off GOTOOLCHAIN=local CGO_ENABLED=0
export GOPROXY=https://proxy.golang.org GOSUMDB=sum.golang.org
curl -fsSL --retry 2 --max-time 180 "https://go.dev/dl/$go_version.linux-$host.tar.gz" -o go.tar.gz
printf '%s  go.tar.gz\n' "$go_sha" | sha256sum --strict -c
tar -xzf go.tar.gz
export PATH=$PWD/go/bin:/usr/bin:/bin
[[ $(go env GOVERSION) == "$go_version" ]]

git init -q upstream
git -C upstream fetch -q --depth 1 "$iron_repo" "refs/tags/$iron_tag"
[[ $(git -C upstream rev-parse 'FETCH_HEAD^{commit}') == "$iron_commit" ]] || { echo 'iron source commit mismatch' >&2; exit 1; }
git -C upstream -c tar.umask=0002 archive --format=tar "$iron_commit" > source.tar
printf '%s  source.tar\n' "$iron_source_sha" | sha256sum --strict -c
mkdir src
tar -xf source.tar -C src
cd src
lock_deps() {
  sha256sum --strict -c /inputs/upstream.sha256
  cmp LICENSE /inputs/LICENSE
}
lock_deps
go mod download
lock_deps
go mod verify
for patch in "${patches[@]}"; do
  git apply --whitespace=nowarn "/inputs/$patch"
done
lock_deps
# No new module downloads may satisfy changes introduced by a patch.
export GOPROXY=off GOSUMDB=off
for target in amd64 arm64; do
  dest=/output/linux-$target
  mkdir "$dest"
  GOOS=linux GOARCH=$target go build -mod=readonly -trimpath -buildvcs=false \
    -ldflags=-buildid= -o "$dest/iron-proxy" ./cmd/iron-proxy
  cp /inputs/{LICENSE,NOTICE} "$dest/"
  go version -m "$dest/iron-proxy" > "$dest/go-build-info.txt"
  (
    cd "$dest"
    printf 'source %s %s %s\nsource_tar_sha256 %s\nbuilder_image %s\ngo_archive_sha256 %s\n' \
      "$iron_repo" "$iron_tag" "$iron_commit" "$iron_source_sha" "$image" "$go_sha"
    printf '\nBuild inputs:\n'
    cat /inputs/{inputs,upstream}.sha256
    printf '\nArtifact files:\n'
    sha256sum iron-proxy LICENSE NOTICE go-build-info.txt
  ) > "$dest/build-receipt.txt"
done
lock_deps
