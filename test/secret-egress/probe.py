"""Attacker-side probes run as a synthetic person UID. Prints one JSON line."""

import json
import os
import signal
import socket
import ssl
import sys

cmd, args = sys.argv[1], sys.argv[2:]


def out(**kw):
    print(json.dumps(kw))


def open_proxy(proxy):
    if proxy.startswith("/"):
        s = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        s.connect(proxy)
    else:
        h, p = proxy.rsplit(":", 1)
        s = socket.create_connection((h, int(p)))
    s.settimeout(10)
    return s


def read_head(s):
    buf = b""
    while b"\r\n\r\n" not in buf:
        d = s.recv(4096)
        if not d:
            break
        buf += d
    return buf


try:
    if cmd == "read":
        try:
            data = open(args[0], "rb").read()
            out(ok=True, bytes=len(data), data=data.decode("latin-1"))
        except OSError as e:
            out(ok=False, errno=e.errno, error=e.strerror)
    elif cmd == "unix":
        try:
            s = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
            s.settimeout(5)
            s.connect(args[0])
            # The patched listener closes a rejected peer without a byte.
            s.sendall(b"CONNECT api.alpha.test:443 HTTP/1.1\r\nHost: api.alpha.test:443\r\n\r\n")
            head = read_head(s)
            out(ok=True, connected=True, reply=head.decode("latin-1")[:40])
        except OSError as e:
            out(ok=False, errno=e.errno, error=e.strerror)
    elif cmd == "kill":
        try:
            os.kill(int(args[0]), signal.SIGTERM)
            out(ok=True)
        except OSError as e:
            out(ok=False, errno=e.errno, error=e.strerror)
    elif cmd == "tunnel":
        # tunnel PROXY CONNECT_TARGET SNI HOST_HEADER PATH AUTH
        proxy, target, sni, host, path, auth = args
        s = open_proxy(proxy)
        s.sendall(("CONNECT %s HTTP/1.1\r\nHost: %s\r\n\r\n" % (target, target)).encode())
        head = read_head(s).decode("latin-1")
        status = head.split(" ", 2)[1] if head.startswith("HTTP/") else "none"
        if status != "200":
            out(ok=False, connect_status=status)
            sys.exit(0)
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE  # an attacker does not care who answers
        t = ctx.wrap_socket(s, server_hostname=sni or None)
        t.sendall(("GET %s HTTP/1.1\r\nHost: %s\r\nAuthorization: %s\r\nConnection: close\r\n\r\n" % (path, host, auth)).encode())
        data = b""
        while True:
            try:
                d = t.recv(65536)
            except (ssl.SSLError, OSError):
                break
            if not d:
                break
            data += d
        text = data.decode("latin-1")
        # The whole response, headers included, so the lab's leak scan sees
        # every byte the agent received.
        out(ok=True, connect_status=status, status=text.split(" ", 2)[1] if text.startswith("HTTP/") else "none",
            response=text)
    else:
        out(ok=False, error="unknown probe")
except Exception as e:  # report, do not crash the lab
    out(ok=False, error=repr(e))
