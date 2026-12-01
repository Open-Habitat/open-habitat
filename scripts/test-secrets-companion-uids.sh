#!/usr/bin/env bash
# The secrets companion's boundary under distinct kernel UIDs, in a disposable
# networkless container: the person, another person, root and the gateway
# against the production companion (ADR 0040), and the broker's companion
# account, ledger and removal steps as root with real useradd/userdel.
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
umask 077
scratch=$(mktemp -d "${TMPDIR:-/var/tmp}/oh-secrets-uids.XXXXXX")
trap 'rm -rf -- "$scratch"' EXIT
go test -race -c -o "$scratch/secrets.test" "$repo/internal/secrets"
go test -race -c -o "$scratch/provision.test" "$repo/internal/provision"
chmod 755 "$scratch" "$scratch/secrets.test" "$scratch/provision.test"
timeout 600 podman run --rm --network none \
  -v "$scratch/secrets.test:/opt/secrets.test:ro" \
  -v "$scratch/provision.test:/opt/provision.test:ro" \
  docker.io/library/ubuntu:24.04 /bin/sh -ec '
    printf "alice:x:21001:21001::/nonexistent:/bin/sh\nbob:x:21002:21002::/nonexistent:/bin/sh\nalice-secrets:x:21101:21101::/nonexistent:/usr/sbin/nologin\nopen-habitat-gateway:x:21900:21900::/nonexistent:/usr/sbin/nologin\n" >> /etc/passwd
    printf "alice:x:21001:\nbob:x:21002:\nalice-secrets:x:21101:\nopen-habitat-gateway:x:21900:\n" >> /etc/group
    cp /opt/secrets.test /opt/provision.test /var/tmp/
    chmod 755 /var/tmp/secrets.test /var/tmp/provision.test
    cd /var/tmp
    SECRETS_UID_CONTAINER=1 ./secrets.test -test.run "^TestCompanionDistinctUIDs$" -test.v -test.count=1
    PROVISION_UID_CONTAINER=1 ./provision.test -test.run "^(TestCompanionAccountAsRoot|TestWithdrawalStopListenersAsRoot)$" -test.v -test.count=1
  '
