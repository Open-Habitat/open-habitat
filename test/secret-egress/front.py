"""Per-person loopback front for clients that only speak HTTPS_PROXY over TCP.

It runs as the person (not the companion), so it holds nothing and adds no
privilege: a blind CONNECT for an unrelated host is dialled with the person's
own network identity. It admits only TCP peers whose kernel-reported socket
owner (/proc/net/tcp, the same table sock_diag reads) is its own UID, then:
- CONNECT host:port listed in --route goes to that companion's Unix socket
  (exact host and port; the kernel checks the socket's permissions);
- any other CONNECT is tunnelled blind, without TLS termination or credentials;
- absolute-form plain-HTTP proxy requests are refused.

Lab fixture only; the product adapter would be Go inside the daemon."""

import os
import socket
import sys
import threading

listen = sys.argv[1]
routes = {}
for spec in sys.argv[2:]:
    hp, path = spec.split("=", 1)
    routes[hp.lower()] = path
me = os.getuid()


def hex_addr(ip, port):
    return "%08X:%04X" % (int.from_bytes(socket.inet_aton(ip), "little"), port)


def peer_uid(conn):
    pip, pport = conn.getpeername()
    lip, lport = conn.getsockname()
    want_local, want_remote = hex_addr(pip, pport), hex_addr(lip, lport)
    with open("/proc/net/tcp") as f:
        next(f)
        for line in f:
            p = line.split()
            # The client's socket: its local end is our peer, its remote end us.
            if p[1] == want_local and p[2] == want_remote:
                return int(p[7])
    return None


def pump(a, b):
    try:
        while True:
            d = a.recv(65536)
            if not d:
                break
            b.sendall(d)
    except OSError:
        pass
    finally:
        for s in (a, b):
            try:
                s.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass


def handle(c):
    try:
        uid = peer_uid(c)
        if uid != me:
            sys.stderr.write("front: rejected peer uid %r\n" % uid)
            c.close()
            return
        head = b""
        while b"\r\n\r\n" not in head:
            d = c.recv(4096)
            if not d or len(head) > 8192:
                c.close()
                return
            head += d
        line = head.split(b"\r\n", 1)[0].decode("latin-1").split()
        if len(line) != 3 or line[0] != "CONNECT":
            c.sendall(b"HTTP/1.1 405 Method Not Allowed\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
            c.close()
            return
        target = line[1].lower()
        if target in routes:
            u = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
            u.connect(routes[target])
            u.sendall(head)  # the companion answers the CONNECT itself
        else:
            host, port = target.rsplit(":", 1)
            u = socket.create_connection((host, int(port)), timeout=10)
            u.settimeout(None)
            c.sendall(b"HTTP/1.1 200 Connection established\r\n\r\n")
            rest = head.split(b"\r\n\r\n", 1)[1]
            if rest:
                u.sendall(rest)
        threading.Thread(target=pump, args=(c, u), daemon=True).start()
        pump(u, c)
    except OSError as e:
        sys.stderr.write("front: %s\n" % e)
        try:
            c.sendall(b"HTTP/1.1 502 Bad Gateway\r\nContent-Length: 0\r\nConnection: close\r\n\r\n")
        except OSError:
            pass
        c.close()


ip, port = listen.rsplit(":", 1)
s = socket.socket()
s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
s.bind((ip, int(port)))
s.listen(64)
while True:
    c, _ = s.accept()
    threading.Thread(target=handle, args=(c,), daemon=True).start()
