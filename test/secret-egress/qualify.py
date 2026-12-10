"""Qualification of the carried build, not the historical stock-gap experiment."""

import http.client
import os
import socket
import ssl
import sys
import time

import lab

A = "alice"
HOLDER = "alice-secrets"
API = "api.alpha.test"
GRAPH = "graph.test"
D = lab.STATE + "/alice"
SOCK = lab.RUN + "/alice/proxy.sock"


def response(conn):
    reply = http.client.HTTPResponse(conn)
    reply.begin()
    return reply


def request(target, authority, path, *, tls=True):
    with socket.socket(socket.AF_UNIX) as sock:
        sock.settimeout(8)
        sock.connect(SOCK)
        print("connected", flush=True)
        sock.sendall(f"CONNECT {target} HTTP/1.1\r\nHost: {target}\r\n\r\n".encode())
        reply = response(sock)
        if reply.status != 200:
            print(reply.status)
            return
        reply.close()
        host = target.split(":")[0]
        if tls:
            ctx = ssl.create_default_context(cafile=f"/home/{A}/egress-ca.pem")
            sock = ctx.wrap_socket(sock, server_hostname=host)
        with sock:
            sock.sendall((f"GET {path} HTTP/1.1\r\nHost: {authority}\r\n"
                          f"Authorization: Bearer {lab.SENTINEL[A]}\r\nConnection: close\r\n\r\n").encode())
            reply = response(sock)
            print(reply.status)
            print(reply.read(8192).decode())


def run_request(user, *args):
    r = lab.as_user(user, [sys.executable, __file__, *args])
    assert r.stdout.startswith("connected\n"), (r.returncode, r.stdout, r.stderr)
    assert not lab.leaks_in(r.stdout + r.stderr, lab.REAL), "synthetic credential exposed to client"
    lines = r.stdout.splitlines()
    return lines[1] if len(lines) > 1 else "closed"


def rule(host, port, methods, paths=None, *, tls=False):
    result = {"host": host, "port": port, "methods": methods}
    if paths:
        result["paths"] = paths
    if tls:
        result["require_tls"] = True
    return result


def qualify():
    lab.setup()
    os.chmod(os.path.dirname(SOCK), 0o2755)  # Deliberately reachable by the other UID.
    lab.write_owned(D + "/oauth/refresh", lab.OAUTH_RT["iron-native"], HOLDER)
    lab.write_owned(D + "/oauth/client", "iron-native", HOLDER)
    oauth = {"name": "oauth_token", "config": {"tokens": [{
        "grant": "refresh_token", "require": True,
        "refresh_token": {"type": "file", "path": D + "/oauth/refresh"},
        "client_id": {"type": "file", "path": D + "/oauth/client"},
        "token_endpoint": "https://issuer.test/token",
        "rules": [rule(GRAPH, 443, ["GET"], ["/v1/me"], tls=True)],
    }]}}
    secret = {"source": {"type": "file", "path": D + "/api-key"},
              "replace": {"proxy_value": lab.SENTINEL[A], "match_headers": ["Authorization"], "require": True},
              "rules": [rule(API, 443, ["GET"], ["/v1/me"], tls=True)]}
    cfg = lab.iron_config(A, extra_transforms=[oauth], secrets_list=[secret])
    cfg["transforms"][0]["config"]["rules"] = [
        rule(host, 443, ["CONNECT"]) for host in (API, GRAPH)] + [
        rule(host, 443, ["GET"], ["/v1/me"]) for host in (API, GRAPH)]
    owner = lab.USERS[A]
    try:
        lab.start_iron(A, HOLDER, cfg, [owner], binary="iron-proxy", umask="000", sock=SOCK)
        inode = os.stat(SOCK).st_ino
        api = f"{API}:443"
        assert run_request(A, api, API, "/v1/me") == "200"
        assert run_request("bob", api, API, "/v1/me") == "closed"
        assert f'"peer_uid":{lab.USERS["bob"]}' in open(lab.ROOT + "/iron-alice.log").read()
        assert f"uid:{owner}:0" in open(lab.ROOT + "/iron-alice.log").read()
        print("PASS distinct UID admission, upstream TLS and UID audit", flush=True)

        before = lab.fixture_log()
        for status, args in [("403", (f"{API}:8443", f"{API}:8443", "/v1/me")),
                             ("400", (api, f"{API}:8443", "/v1/me")),
                             ("400", (api, "evil.test", "/v1/me")),
                             ("403", (api, API, "/other")),
                             ("closed", (api, API, "/v1/me", "plain"))]:
            actual = run_request(A, *args)
            assert actual == status, (args, actual, status)
        assert "connect_origin_mismatch" in open(lab.ROOT + "/iron-alice.log").read()
        assert lab.fixture_log() == before, "mismatched request reached upstream"
        print("PASS exact CONNECT and request HTTPS origins; path rechecked", flush=True)

        # All other listener names are unique: the fatal error must be the
        # target socket collision, not a failure on a private listener.
        for key in ("http_listen", "https_listen"):
            cfg["proxy"][key] += ".duplicate"
        cfg["metrics"]["listen"] += ".duplicate"
        dup = lab.start_iron("alice:duplicate", HOLDER, cfg, [owner], binary="iron-proxy")
        assert dup.wait(14) == 1
        duplicate_log = open(lab.ROOT + "/iron-alice-duplicate.log").read()
        assert "tunnel listen" in duplicate_log and "address already in use" in duplicate_log
        assert os.stat(SOCK).st_ino == inode
        assert run_request(A, api, API, "/v1/me") == "200"
        print("PASS duplicate fails nonzero without replacing live listener", flush=True)

        # An inode that is bound but not listening is also not ours to unlink.
        pending = os.path.dirname(SOCK) + "/pending.sock"
        with socket.socket(socket.AF_UNIX) as held:
            held.bind(pending)
            inode = os.stat(pending).st_ino
            cfg["proxy"]["tunnel_listen"] = "unix:" + pending
            for key in ("http_listen", "https_listen"):
                cfg["proxy"][key] += ".bound"
            cfg["metrics"]["listen"] += ".bound"
            p = lab.start_iron("alice:bound", HOLDER, cfg, [owner], binary="iron-proxy")
            assert p.wait(14) == 1 and os.stat(pending).st_ino == inode
            bound_log = open(lab.ROOT + "/iron-alice-bound.log").read()
            assert "tunnel listen" in bound_log and "address already in use" in bound_log
        print("PASS bound, not-yet-listening socket left intact", flush=True)

        for i in range(3):
            if i:
                time.sleep(lab.ACCESS_TTL - 10 + 1.5)
            assert run_request(A, f"{GRAPH}:443", GRAPH, "/v1/me") == "200"
            assert lab.issuer_counts("iron-native").get("refresh") == i + 1
        print("PASS three OAuth exchanges on separate, completed requests", flush=True)
    finally:
        for name in reversed(tuple(lab.procs)):
            if lab.procs[name].poll() is None:
                lab.stop(name)
    assert not os.path.lexists(SOCK), "clean shutdown left own socket behind"
    print("PASS clean shutdown removed owned path", flush=True)


if __name__ == "__main__":
    if len(sys.argv) > 1:
        try:
            request(*sys.argv[1:4], tls=len(sys.argv) == 4)
        except (OSError, http.client.RemoteDisconnected):
            sys.exit(1)
    else:
        qualify()
