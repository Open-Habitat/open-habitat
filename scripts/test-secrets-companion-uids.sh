#!/usr/bin/env bash
# The secrets companion's boundary under distinct kernel UIDs, in a disposable
# networkless container: the person, another person, root and the gateway
# against the production companion (ADR 0040), the messaging control, use
# socket and supervised fake adapter (ADR 0043), and the broker's companion
# account, ledger and removal steps as root with real useradd/userdel, and
# the held relay (mcp-relay microsoft --held) reaching only the companion.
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
chmod 755 "$scratch" "$scratch/secrets.test" "$scratch/provision.test"
timeout 600 podman run --rm --network none \
  -v "$scratch/secrets.test:/opt/secrets.test:ro" \
  -v "$scratch/provision.test:/opt/provision.test:ro" \
  docker.io/library/ubuntu:24.04 /bin/sh -ec '
    printf "alice:x:21001:21001::/nonexistent:/bin/sh\nbob:x:21002:21002::/nonexistent:/bin/sh\nalice-secrets:x:21101:21101::/nonexistent:/usr/sbin/nologin\nopen-habitat-gateway:x:21900:21900::/nonexistent:/usr/sbin/nologin\n" >> /etc/passwd
    printf "alice:x:21001:\nbob:x:21002:\nalice-secrets:x:21101:\nopen-habitat-gateway:x:21900:\n" >> /etc/group
    install -d -o root -g root -m 0711 /run/oh-egress
    cp /opt/secrets.test /opt/provision.test /var/tmp/
    chmod 755 /var/tmp/secrets.test /var/tmp/provision.test
    cd /var/tmp
    SECRETS_UID_CONTAINER=1 ./secrets.test -test.run "^TestCompanionDistinctUIDs$" -test.v -test.count=1
    SECRETS_UID_CONTAINER=1 ./secrets.test -test.run "^TestMessagingDistinctUIDs$" -test.v -test.count=1
    PROVISION_UID_CONTAINER=1 ./provision.test -test.run "^(TestCompanionAccountAsRoot|TestWithdrawalStopListenersAsRoot|TestUsePlaneLifecycleAsRoot|TestCompanionHoldsAsRoot)$" -test.v -test.count=1
  '
