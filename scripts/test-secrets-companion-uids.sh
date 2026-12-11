#!/usr/bin/env bash
# The secrets companion's boundary under distinct kernel UIDs, in a disposable
# networkless container: the person, another person, root and the gateway
# against the production companion (ADR 0040), the messaging control, use
# socket and supervised fake adapter (ADR 0043), and the broker's companion
# account, ledger and removal steps as root with real useradd/userdel, the
# held relay (mcp-relay microsoft --held) reaching only the companion, and
# the static-key route through the pinned iron-proxy as the companion's
# child (ADR 0042). OH_IRON_BUILD names an existing build-iron-runtime.sh
# output; without it the script builds one (rootless Podman, network).
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
umask 077
scratch_base=${OH_AGENT_SCRATCH:-/var/tmp/agent-scratch}
exec 9>"$scratch_base/.lease"
flock --shared 9
scratch=$(mktemp -d "$scratch_base/secrets-uids.XXXXXX")
trap 'rm -rf -- "$scratch"' EXIT
export TMPDIR="$scratch"
timeout 180 go test -race -c -o "$scratch/secrets.test" "$repo/internal/secrets"
timeout 180 go test -race -c -o "$scratch/provision.test" "$repo/internal/provision"
iron_build=${OH_IRON_BUILD:-}
if [[ -z $iron_build ]]; then
  iron_build=$(timeout 1500 "$repo/scripts/build-iron-runtime.sh" "$scratch/iron-build")
fi
case $(uname -m) in x86_64) arch=amd64;; aarch64) arch=arm64;; *) echo 'unsupported architecture' >&2; exit 2;; esac
iron_digest=$(awk '$2 == "iron-proxy" && NF == 2 { print $1 }' "$iron_build/linux-$arch/build-receipt.txt")
[[ $iron_digest =~ ^[0-9a-f]{64}$ ]] || { echo 'iron build receipt names no artifact digest' >&2; exit 1; }
install -m 755 "$iron_build/linux-$arch/iron-proxy" "$scratch/iron-proxy"
(cd "$scratch" && printf '%s  iron-proxy\n' "$iron_digest" | sha256sum --strict -c >/dev/null)
chmod 755 "$scratch" "$scratch/secrets.test" "$scratch/provision.test"
timeout 600 podman run --rm --network none \
  -v "$scratch/secrets.test:/opt/secrets.test:ro" \
  -v "$scratch/provision.test:/opt/provision.test:ro" \
  -v "$scratch/iron-proxy:/opt/iron-proxy:ro" \
  docker.io/library/ubuntu:24.04 /bin/sh -ec '
    printf "alice:x:21001:21001::/nonexistent:/bin/sh\nbob:x:21002:21002::/nonexistent:/bin/sh\nalice-secrets:x:21101:21101::/nonexistent:/usr/sbin/nologin\nopen-habitat-gateway:x:21900:21900::/nonexistent:/usr/sbin/nologin\n" >> /etc/passwd
    printf "alice:x:21001:\nbob:x:21002:\nalice-secrets:x:21101:\nopen-habitat-gateway:x:21900:\n" >> /etc/group
    install -d -o root -g root -m 0711 /run/oh-egress
    cp /opt/secrets.test /opt/provision.test /var/tmp/
    chmod 755 /var/tmp/secrets.test /var/tmp/provision.test
    cd /var/tmp
    SECRETS_UID_CONTAINER=1 ./secrets.test -test.run "^TestCompanionDistinctUIDs$" -test.v -test.count=1
    SECRETS_UID_CONTAINER=1 ./secrets.test -test.run "^TestMessagingDistinctUIDs$" -test.v -test.count=1
    SECRETS_UID_CONTAINER=1 ./secrets.test -test.run "^TestEgressDistinctUIDs$" -test.v -test.count=1
    PROVISION_UID_CONTAINER=1 ./provision.test -test.run "^(TestCompanionAccountAsRoot|TestWithdrawalStopListenersAsRoot|TestUsePlaneLifecycleAsRoot|TestCompanionHoldsAsRoot)$" -test.v -test.count=1
  '
