#!/usr/bin/env bash
# Protected Microsoft connections (ADR 0049) under distinct kernel UIDs, in a
# disposable networkless container: the product binary as the person's secrets
# companion, the relay as the person, another person and the gateway, with the
# pinned MSAL against a synthetic Entra and Graph on loopback. No tenant,
# account or network is involved: NET_ADMIN only gives the container's own
# loopback the public address the companion insists on for file storage. Needs npm's cache or registry for the locked
# modules, or OH_TEST_MICROSOFT_RUNTIME naming a directory that already has
# the integrations profile's node_modules. The second test runs the trial
# driver for real installations, trial-microsoft-protected.mjs, in the same lab.
# OH_MICROSOFT_LAB names one of the two.
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
umask 077
scratch_base=${OH_AGENT_SCRATCH:-/var/tmp/agent-scratch}
exec 9>"$scratch_base/.lease"
flock --shared 9
scratch=$(mktemp -d "$scratch_base/microsoft-uids.XXXXXX")
trap 'rm -rf -- "$scratch"' EXIT
export TMPDIR="$scratch"
lab="$scratch/lab"
mkdir "$lab"
cd "$repo"
# The race detector watches the companion's own serialization here too.
timeout 300 go build -race -o "$lab/open-habitat" ./cmd/open-habitat
CGO_ENABLED=0 timeout 180 go build -o "$lab/open-habitat-mcp-relay" ./cmd/open-habitat-mcp-relay
timeout 300 go test -c -o "$lab/lab.test" ./internal/cli
cp runtime/profiles/integrations/{package.json,package-lock.json,microsoft-protected.mjs,microsoft-protected-cli.mjs,microsoft-protected.test.mjs} "$lab/"
cp scripts/trial-microsoft-protected.mjs "$lab/"
if [[ -n ${OH_TEST_MICROSOFT_RUNTIME:-} ]]; then
  cp -R "$OH_TEST_MICROSOFT_RUNTIME/node_modules" "$lab/node_modules"
else
  (cd "$lab" && timeout 300 npm ci --ignore-scripts --no-audit --no-fund --silent)
fi
cp "$(node -p process.execPath)" "$lab/node"
# The one difference from the installed wrapper is the trusted test CA.
cat > "$lab/microsoft-protected" <<'WRAPPER'
#!/bin/sh
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
NODE_EXTRA_CA_CERTS=/run/oh-lab/tls.pem exec "$here/node" "$here/microsoft-protected-cli.mjs" "$@"
WRAPPER
chmod -R a+rX "$scratch"
chmod 755 "$lab/microsoft-protected"
timeout 60 "$lab/node" "$lab/microsoft-protected.test.mjs"
# Each test has the fixed paths of a whole host, so each gets its own.
in_container() {
  timeout 600 podman run --rm --network none --cap-add NET_ADMIN --tmpfs /home \
    --add-host login.microsoftonline.com:127.0.0.1 --add-host graph.microsoft.com:127.0.0.1 --add-host contoso.sharepoint.com:13.107.136.10 \
    -v "$lab:/opt/lab:ro" docker.io/library/ubuntu:24.04 /bin/sh -ec '
      printf "alice:x:21001:21001::/home/alice:/bin/sh\nbob:x:21002:21002::/nonexistent:/bin/sh\nalice-secrets:x:21101:21101::/nonexistent:/usr/sbin/nologin\nopen-habitat-gateway:x:21900:21900::/nonexistent:/usr/sbin/nologin\n" >> /etc/passwd
      printf "alice:x:21001:\nbob:x:21002:\nalice-secrets:x:21101:\nopen-habitat-gateway:x:21900:\n" >> /etc/group
      mkdir -p /opt/open-habitat
      MICROSOFT_UID_CONTAINER=1 /opt/lab/lab.test -test.run "^$1\$" -test.v -test.count=1 -test.timeout 540s
    ' sh "$1"
}
for name in ${OH_MICROSOFT_LAB:-TestMicrosoftProtectedDistinctUIDs TestMicrosoftTrialDriver}; do in_container "$name"; done
