#!/usr/bin/env bash
# Real PID 1 and two distinct synthetic UIDs in a disposable, disconnected
# guest. Use rootful Podman so proc mount GIDs are in the initial userns, as
# on the supported host. The only mount that changes is the guest's /proc.
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
: "${OH_CENSUS_GUEST_IMAGE:=localhost/open-habitat-proc-uids:ubuntu-24.04}"
if [[ $(id -u) == 0 ]]; then pod=(podman); else pod=(sudo -n podman); fi
"${pod[@]}" image exists "$OH_CENSUS_GUEST_IMAGE"
scratch=$(mktemp -d "${TMPDIR:-/var/tmp/agent-scratch}/census-systemd.XXXXXX")
cleanup() {
  if [[ -n ${guest:-} ]]; then "${pod[@]}" rm -f "$guest" >/dev/null; fi
  rm -f -- "$scratch/open-habitat" "$scratch/probe"
  rmdir -- "$scratch"
}
trap cleanup EXIT
CGO_ENABLED=0 go build -C "$repo" -o "$scratch/open-habitat" ./cmd/open-habitat
CGO_ENABLED=0 go test -C "$repo" -c -o "$scratch/probe" ./internal/procreader
guest=$("${pod[@]}" run -d --systemd=always --network none \
  --pid=private --cap-add SYS_ADMIN --cap-add SYS_PTRACE --cap-add MKNOD \
  --security-opt unmask=ALL \
  --security-opt apparmor=unconfined --cgroupns=private \
  "$OH_CENSUS_GUEST_IMAGE" /usr/lib/systemd/systemd --unit=basic.target)
"${pod[@]}" exec "$guest" mkdir -p /etc/sysusers.d
"${pod[@]}" cp "$scratch/open-habitat" "$guest:/opt/open-habitat"
"${pod[@]}" cp "$scratch/probe" "$guest:/usr/local/bin/census-probe"
for f in open-habitat-proc.service open-habitat-procreader.service open-habitat-procreader.socket; do
  "${pod[@]}" cp "$repo/systemd/$f" "$guest:/etc/systemd/system/$f"
done
"${pod[@]}" cp "$repo/sysusers.d/open-habitat.conf" "$guest:/etc/sysusers.d/open-habitat.conf"
"${pod[@]}" cp "$repo/sysusers.d/open-habitat-procreader.conf" "$guest:/etc/sysusers.d/open-habitat-procreader.conf"
"${pod[@]}" exec -i "$guest" /bin/bash -sEeuo pipefail <<'GUEST'
trap 'journalctl -u open-habitat-proc.service -u open-habitat-procreader.service -u open-habitat-procreader.socket -u fixture-alice.service -u fixture-bob.service -u fixture-service-canary.service --no-pager >&2' ERR
systemctl start basic.target
mv /opt/open-habitat /opt/fixture-bin
install -D /opt/fixture-bin /opt/open-habitat/current/open-habitat
systemd-sysusers /etc/sysusers.d/open-habitat.conf /etc/sysusers.d/open-habitat-procreader.conf
for entry in alice:21001 bob:21002 outsider:21003; do
  name=${entry%:*}
  uid=${entry#*:}
  groupadd -g "$uid" "fixture-$name"
  useradd -u "$uid" -g "$uid" -M -d /nonexistent "fixture-$name"
done
gid=$(getent group open-habitat-proc | cut -d: -f3)
sed -i "s/@PROC_GID@/$gid/g" /etc/systemd/system/open-habitat-proc.service /etc/systemd/system/open-habitat-procreader.service
systemd-analyze verify --man=no open-habitat-procreader.socket open-habitat-procreader.service
# Podman protects its underlying proc mount. The service remounts this new
# mount in PID 1's namespace, not a mount private to podman exec.
nsenter --target 1 --mount -- mount -t proc proc /proc
systemctl daemon-reload
systemctl start open-habitat-proc.service
systemctl enable --now open-habitat-procreader.socket
cp /usr/bin/sleep /usr/local/bin/name-canary
systemd-run --quiet --unit=fixture-alice --slice=user.slice --uid=21001 --service-type=exec /bin/bash -c 'exec -a argv-canary /usr/local/bin/name-canary 90'
systemd-run --quiet --unit=fixture-bob --slice=user.slice --uid=21002 --service-type=exec /usr/bin/sleep 90
systemd-run --quiet --unit=fixture-service-canary --service-type=exec /usr/bin/sleep 90
export OH_CENSUS_ALICE=$(systemctl show -p MainPID --value fixture-alice.service)
export OH_CENSUS_BOB=$(systemctl show -p MainPID --value fixture-bob.service)
export OH_CENSUS_SERVICE=$(systemctl show -p MainPID --value fixture-service-canary.service)
probe() { nsenter --target 1 --mount -- setpriv --reuid "$1" --regid "$2" --clear-groups /usr/local/bin/census-probe -test.run '^TestCensusSystemdGuest$' -test.v; }
gateway_uid=$(id -u open-habitat-gateway)
gateway_gid=$(id -g open-habitat-gateway)
OH_CENSUS_GUEST_ROLE=gateway probe "$gateway_uid" "$gateway_gid"
OH_CENSUS_GUEST_ROLE=person OH_CENSUS_OWN=$OH_CENSUS_ALICE probe 21001 21001
OH_CENSUS_GUEST_ROLE=person OH_CENSUS_OWN=$OH_CENSUS_BOB probe 21002 21002
OH_CENSUS_GUEST_ROLE=foreign-group probe 21003 "$gateway_gid"
systemctl stop open-habitat-procreader.socket open-habitat-procreader.service
OH_CENSUS_GUEST_ROLE=gateway OH_CENSUS_STOPPED=1 probe "$gateway_uid" "$gateway_gid"
systemctl is-active --quiet fixture-service-canary.service
# Keep hidepid but use another group; the hardened reader must fail closed.
nsenter --target 1 --mount -- mount -i -o remount,hidepid=2,gid=21003 /proc
systemctl start open-habitat-procreader.socket
OH_CENSUS_GUEST_ROLE=gateway OH_CENSUS_DRIFT=1 probe "$gateway_uid" "$gateway_gid"
systemctl is-failed --quiet open-habitat-procreader.service
GUEST
