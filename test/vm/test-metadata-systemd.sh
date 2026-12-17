#!/usr/bin/env bash
# This deliberately changes systemd and resolver state. Only run it on a fresh
# disposable Ubuntu VM, never on a serving host or shared systemd container.
set -euo pipefail
umask 077
if [[ $# != 4 || $1 != --disposable-vm || $EUID != 0 || ! -x $2 || ! -x $3 || ! -f $4 ]] ||
   ! systemd-detect-virt --vm --quiet || systemd-detect-virt --container --quiet; then
  echo 'usage (root on a disposable VM only): test-metadata-systemd.sh --disposable-vm /path/to/provision.test /path/to/host.test /path/to/pinned-page-reader.mjs' >&2
  exit 2
fi
provision_test=$(realpath "$2")
host_test=$(realpath "$3")
uid=32000
person=metadata-test
slice=user-$uid.slice
daemon=open-habitat-daemon@$person.service
if getent passwd "$uid" >/dev/null || getent passwd "$person" >/dev/null ||
   [[ -e /etc/systemd/system/$slice.d || -e /etc/systemd/system/$daemon || -e /usr/lib/systemd/system/open-habitat-daemon@.service ]]; then
  echo 'fixture account or product units already exist; use a fresh disposable VM' >&2
  exit 2
fi
work=$(mktemp -d /run/oh-metadata-test.XXXXXX)
chmod 0755 "$work"
mkdir -m 0777 "$work/signals" # synthetic user and root both signal the fixture
export WORK=$work
useradd -m -U -u "$uid" "$person"
# First admission must load policy even before there is a running user slice.
OH_METADATA_VM_ACTION=install "$provision_test" -test.run '^TestMetadataSliceVM$' -test.v
OH_METADATA_VM_ACTION=remove "$provision_test" -test.run '^TestMetadataSliceVM$' -test.v
loginctl enable-linger "$person"
systemctl start "user@$uid.service"
as_user() { runuser -u "$person" -- env XDG_RUNTIME_DIR=/run/user/$uid DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/$uid/bus "$@"; }

# All test traffic is synthetic. The VM owns each address, proving the
# controls would succeed without the product policy; no provider is contacted.
ip addr add 169.254.169.254/32 dev lo
ip -6 addr add fd00:ec2::254/128 dev lo nodad
ip -6 addr add fd20:ce::254/128 dev lo nodad
ip addr add 192.0.2.53/32 dev lo
cat >"$work/probe.py" <<'PY'
import pathlib, socket, socketserver, sys, threading, time

addresses = ('169.254.169.254', 'fd00:ec2::254', 'fd20:ce::254', '127.0.0.1')
port = 18081

def echo(conn):
    with conn:
        while data := conn.recv(1):
            conn.sendall(data)

def check(blocked, conns=None):
    for i, addr in enumerate(addresses):
        expected = not blocked or i == len(addresses) - 1
        try:
            if conns is None:
                with socket.create_connection((addr, port), timeout=.6) as conn:
                    conn.sendall(b'x')
                    assert conn.recv(1) == b'x'
            else:
                conns[i].sendall(b'x')
                assert conns[i].recv(1) == b'x'
        except (TimeoutError, PermissionError):
            assert not expected, f'{addr}: positive control failed'
        else:
            assert expected, f'{addr}: traffic passed after reload'

match sys.argv[1]:
    case 'serve':
        class Handler(socketserver.BaseRequestHandler):
            def handle(self):
                echo(self.request)
        for addr in addresses:
            family = socket.AF_INET6 if ':' in addr else socket.AF_INET
            cls = type('Server', (socketserver.ThreadingTCPServer,), {'address_family': family})
            s = cls((addr, port), Handler)
            threading.Thread(target=s.serve_forever, daemon=True).start()
        pathlib.Path(sys.argv[2], 'server-ready').touch()
        threading.Event().wait()
    case 'running':
        state = pathlib.Path(sys.argv[2])
        conns = [socket.create_connection((addr, port), timeout=.6) for addr in addresses]
        check(False, conns)
        (state / 'ready').touch()
        while not (state / 'reloaded').exists():
            time.sleep(.1)
        check(True, conns)
        check(True)
        (state / 'passed').touch()
    case 'open' | 'blocked':
        check(sys.argv[1] == 'blocked')
PY
chmod 0644 "$work/probe.py"
install -m 0644 "$4" "$work/extension.mjs"
cat >"$work/page-reader.mjs" <<'JS'
import { strict as assert } from 'node:assert';
import http from 'node:http';
import { egress } from './extension.mjs';

// A direct read of a local URL permits local destinations in the extension.
// Exercise the real network helper to show the slice still blocks metadata.
const out = await egress({ allowLocal: true, maxBytes: 1024 });
try {
    for (const host of ['169.254.169.254', '[fd00:ec2::254]', '[fd20:ce::254]', '127.0.0.1']) {
        const allowed = process.argv[2] === 'open' || host === '127.0.0.1';
        const connected = await new Promise((ok, fail) => {
            const req = http.request(out.proxy.server, { method: 'CONNECT', path: `${host}:18081` });
            req.on('connect', (res, socket) => { socket.destroy(); ok(res.statusCode === 200); });
            req.on('error', err => err.code === 'ECONNRESET' || err.message === 'test deadline' ? ok(false) : fail(err));
            req.setTimeout(800, () => req.destroy(new Error('test deadline')));
            req.end();
        });
        assert.equal(connected, allowed, host);
    }
} finally {
    await out.close();
}
JS
chmod 0644 "$work/page-reader.mjs"
await_file() {
  for ((i=0;i<100;i++)); do [[ ! -e $1 ]] || return 0; sleep .1; done
  journalctl --no-pager -n 40 >&2
  return 1
}
systemd-run --quiet --unit=oh-metadata-echo /usr/bin/python3 "$work/probe.py" serve "$work/signals"
await_file "$work/signals/server-ready"
# Start the daemon and a user service before installing the new policy.
printf '[Slice]\nMemoryMax=1G\n' >"/etc/systemd/system/$slice.d/budget.conf"
cat >"/etc/systemd/system/$daemon" <<EOF
[Service]
User=$person
Slice=$slice
ExecStart=/usr/bin/python3 $work/probe.py running $work/signals/daemon
EOF
mkdir -m 0777 "$work/signals/daemon" "$work/signals/manager"
systemctl daemon-reload
systemctl start "$daemon"
as_user systemd-run --user --quiet --unit=oh-metadata-running /usr/bin/python3 "$work/probe.py" running "$work/signals/manager"
await_file "$work/signals/daemon/ready"
await_file "$work/signals/manager/ready"
# A system-managed scope in the same placement as an SSH/login session.
session_probe() {
  systemd-run --scope --quiet --slice="$slice" --unit=session-oh-metadata.scope \
    runuser -u "$person" -- /usr/bin/python3 "$work/probe.py" "$1"
}
session_probe open
as_user systemd-run --user --quiet --pipe --wait --collect /usr/bin/node "$work/page-reader.mjs" open
OH_METADATA_VM_ACTION=install "$provision_test" -test.run '^TestMetadataSliceVM$' -test.v
# Wait for PID 1 to finish queued cgroup realization, without racing the
# assertions in the already-running processes.
session_probe blocked
OH_METADATA_VM_REPORT=metadata_bpf_attached_traffic_unverified "$host_test" -test.run '^TestMetadataBPFLive$' -test.v
/usr/bin/python3 "$work/probe.py" open
for leaf in daemon manager; do touch "$work/signals/$leaf/reloaded"; done
for leaf in daemon manager; do await_file "$work/signals/$leaf/passed"; done
echo 'PASS IPv4 and both IPv6 addresses blocked in daemon, user manager and system session scope, including pre-existing connections'

# Simulate a cloud DNS server sharing the blocked IPv4 address. resolved is
# outside the user's slice; verify raw DNS to the stub, not just NSS/D-Bus.
systemd-run --quiet --unit=oh-metadata-dns /usr/sbin/dnsmasq --keep-in-foreground --no-resolv \
  --listen-address=169.254.169.254 --bind-interfaces --address=/proof.metadata-test.example/192.0.2.10
install -d -m 0755 /run/systemd/resolved.conf.d
cat >/run/systemd/resolved.conf.d/99-oh-metadata-test.conf <<'EOF'
[Resolve]
DNS=169.254.169.254
Domains=~metadata-test.example
DNSStubListener=yes
DNSStubListenerExtra=192.0.2.53
Cache=no
EOF
chmod 0644 /run/systemd/resolved.conf.d/99-oh-metadata-test.conf
ln -sfn /run/systemd/resolve/stub-resolv.conf /etc/resolv.conf
systemctl restart systemd-resolved
name=proof.metadata-test.example
[[ $(dig +short +tries=1 +time=2 @169.254.169.254 "$name") == 192.0.2.10 ]]
user_probe() { as_user systemd-run --user --quiet --pipe --wait --collect "$@"; }
user_probe /usr/bin/node "$work/page-reader.mjs" blocked
echo 'PASS pinned page-reader network proxy uses the protected slice'
[[ $(user_probe /usr/bin/dig +short +tries=1 +time=2 "$name") == 192.0.2.10 ]]
if user_probe /usr/bin/dig +short +tries=1 +time=1 @169.254.169.254 "$name"; then
  echo 'protected process reached the direct metadata DNS socket' >&2; exit 1
fi
echo 'PASS host stub forwards DNS to the blocked IP from outside the user slice'

# Real rootless Podman with a separate network namespace. The DNS address
# reachable from that namespace is bound by resolved, never the upstream.
mkdir -p "$work/rootfs/bin"
install -m 0755 /usr/bin/busybox "$work/rootfs/bin/busybox"
tar -C "$work/rootfs" -cf - . | user_probe /usr/bin/podman import - localhost/metadata-test:lab
container_dns=$(user_probe /usr/bin/podman run --rm --network slirp4netns --dns 192.0.2.53 \
  localhost/metadata-test:lab /bin/busybox nslookup -type=A "$name")
grep -q '192\.0\.2\.10' <<<"$container_dns"
echo 'PASS rootless container resolves through a reachable host stub'

install -d -m 0755 "/run/systemd/system/user@$uid.service.d"
printf '[Service]\nIPAddressAllow=fd20:ce::/64\n' >"/run/systemd/system/user@$uid.service.d/override.conf"
systemctl daemon-reload
OH_METADATA_VM_REPORT=metadata_policy_loaded_allow_overrides_deny "$host_test" -test.run '^TestMetadataBPFLive$' -test.v
rm "/run/systemd/system/user@$uid.service.d/override.conf"

OH_METADATA_VM_ACTION=remove "$provision_test" -test.run '^TestMetadataSliceVM$' -test.v
session_probe open
[[ -f /etc/systemd/system/$slice.d/budget.conf ]]
echo 'PASS remove and reload restore reachability without removing administrator drop-ins'
